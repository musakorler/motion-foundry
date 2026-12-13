// Invoked only by vision.js, from a private scratch directory. Keep image
// feature prints in process. Emit distances, never vectors or face crops.
#import <Foundation/Foundation.h>
#import <ImageIO/ImageIO.h>
#import <Vision/Vision.h>
#import <CoreML/CoreML.h>

// Keep inference on CPU alongside a potentially GPU-bound renderer.
static void useCPU(VNRequest *request) {
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 140000
    if (@available(macOS 14.0, *)) {
        NSDictionary *devices = [request supportedComputeStageDevicesAndReturnError:NULL];
        for (NSString *stage in devices) {
            for (id device in devices[stage]) {
                if ([device isKindOfClass:MLCPUComputeDevice.class])
                    [request setComputeDevice:device forComputeStage:stage];
            }
        }
    }
#else
    request.usesCPUOnly = YES;
#endif
}

static CGImageRef thumbnail(NSString *name) {
    NSURL *url = [NSURL fileURLWithPath:name];
    CGImageSourceRef source = CGImageSourceCreateWithURL((__bridge CFURLRef)url, NULL);
    if (!source) return NULL;
    NSDictionary *info = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, NULL));
    double width = [info[(__bridge NSString *)kCGImagePropertyPixelWidth] doubleValue];
    double height = [info[(__bridge NSString *)kCGImagePropertyPixelHeight] doubleValue];
    if (!(width > 0 && height > 0 && width * height <= 50000000)) {
        CFRelease(source);
        return NULL;
    }
    NSDictionary *options = @{
        (__bridge NSString *)kCGImageSourceCreateThumbnailFromImageAlways: @YES,
        (__bridge NSString *)kCGImageSourceCreateThumbnailWithTransform: @YES,
        (__bridge NSString *)kCGImageSourceThumbnailMaxPixelSize: @1280
    };
    CGImageRef image = CGImageSourceCreateThumbnailAtIndex(source, 0, (__bridge CFDictionaryRef)options);
    CFRelease(source);
    return image;
}

static NSArray *landmarks(NSDictionary *points) {
    NSMutableArray *result = [NSMutableArray array];
    // Image coordinates use top left as origin, like the options JSON.
    for (VNRecognizedPoint *point in points.allValues) {
        if (point.confidence >= 0.3)
            [result addObject:@[@(point.x), @(1 - point.y)]];
    }
    return result;
}

static NSArray *cropPrints(CGImageRef image, NSArray<VNFaceObservation *> *faces) {
    NSMutableArray *prints = [NSMutableArray array];
    if (faces.count != 1) return prints;
    CGFloat w = CGImageGetWidth(image), h = CGImageGetHeight(image);
    for (VNFaceObservation *face in faces) {
        CGRect rect = VNImageRectForNormalizedRect(face.boundingBox, w, h);
        if (MIN(rect.size.width, rect.size.height) < 32) continue;
        rect.origin.y = h - CGRectGetMaxY(rect);
        CGImageRef crop = CGImageCreateWithImageInRect(image, rect);
        if (!crop) continue;
        VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCGImage:crop options:@{}];
        CGImageRelease(crop);
        VNGenerateImageFeaturePrintRequest *request = [VNGenerateImageFeaturePrintRequest new];
        useCPU(request);
        if ([handler performRequests:@[request] error:NULL] && request.results.firstObject)
            [prints addObject:request.results.firstObject];
    }
    return prints;
}

static NSDictionary *observe(CGImageRef image) {
    VNDetectFaceRectanglesRequest *faces = [VNDetectFaceRectanglesRequest new];
    VNDetectHumanHandPoseRequest *hands = [VNDetectHumanHandPoseRequest new];
    hands.maximumHandCount = 8;
    VNDetectHumanBodyPoseRequest *bodies = [VNDetectHumanBodyPoseRequest new];
    VNGenerateImageFeaturePrintRequest *scene = [VNGenerateImageFeaturePrintRequest new];
    VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCGImage:image options:@{}];
    NSArray *requests = @[faces,hands,bodies,scene];
    for (VNRequest *request in requests) useCPU(request);
    if (![handler performRequests:requests error:NULL] || !scene.results.firstObject)
        return nil;

    NSMutableArray *handPoints = [NSMutableArray array], *bodyPoints = [NSMutableArray array];
    for (VNHumanHandPoseObservation *hand in hands.results) {
        NSArray *points = landmarks([hand recognizedPointsForJointsGroupName:VNHumanHandPoseObservationJointsGroupNameAll error:NULL]);
        if (points.count) [handPoints addObject:points];
    }
    for (VNHumanBodyPoseObservation *body in bodies.results) {
        NSDictionary *points = [body recognizedPointsForJointsGroupName:VNHumanBodyPoseObservationJointsGroupNameAll error:NULL];
        NSMutableDictionary *pose = [NSMutableDictionary dictionary];
        for (NSString *name in points) {
            VNRecognizedPoint *joint = points[name];
            if (joint.confidence >= 0.3) pose[name] = @[@(joint.x), @(1 - joint.y)];
        }
        if (pose.count) [bodyPoints addObject:pose];
    }
    NSArray *crops = cropPrints(image, faces.results);
    return @{@"scene":scene.results.firstObject, @"crops":crops,
             @"observed":@{@"faces":@(faces.results.count), @"usableCrops":@(crops.count),
                           @"hands":handPoints, @"poses":bodyPoints}};
}

static id distanceBetween(VNFeaturePrintObservation *a, VNFeaturePrintObservation *b) {
    float distance;
    if (!a || !b || ![a computeDistance:&distance toFeaturePrintObservation:b error:NULL] || !isfinite(distance))
        return NSNull.null;
    return @(round((double)distance * 1000.0) / 1000.0);
}

// Generic image changes only. No attempt to assign identities or compare
// ambiguous pairs of faces from group shots.
static NSDictionary *compare(NSDictionary *a, NSDictionary *b) {
    NSArray *left = a[@"crops"], *right = b[@"crops"];
    BOOL single = [a[@"observed"][@"faces"] intValue] == 1 && [b[@"observed"][@"faces"] intValue] == 1;
    return @{@"scene":distanceBetween(a[@"scene"],b[@"scene"]),
             @"faceCrop":single ? distanceBetween(left.firstObject,right.firstObject) : NSNull.null};
}

int main(int argc, char *argv[]) {
    @autoreleasepool {
        if (argc != 3) return 1;
        int refs = atoi(argv[1]), frames = atoi(argv[2]);
        if (refs < 0 || refs > 5 || frames < 1 || frames > 200) return 1;
        NSMutableArray *references = [NSMutableArray array], *samples = [NSMutableArray array];
        NSDictionary *previous = nil;
        for (int i = 0; i < refs + frames; i++) {
            @autoreleasepool {
                NSString *name = i < refs ? [NSString stringWithFormat:@"ref-%d",i+1]
                    : [NSString stringWithFormat:@"sample-%03d.jpg",i-refs+1];
                CGImageRef image = thumbnail(name);
                if (!image) return 2;
                NSDictionary *item = observe(image);
                CGImageRelease(image);
                if (!item) return 3;
                if (i < refs) {
                    [references addObject:item];
                    continue;
                }
                NSMutableArray *distances = [NSMutableArray array];
                for (NSDictionary *ref in references) [distances addObject:compare(item,ref)];
                [samples addObject:@{@"observed":item[@"observed"], @"previous":compare(item,previous),
                                     @"references":distances}];
                previous = item;
            }
        }
        NSDictionary *result = @{@"references":[references valueForKey:@"observed"], @"samples":samples};
        NSData *json = [NSJSONSerialization dataWithJSONObject:result options:0 error:NULL];
        if (!json) return 4;
        [NSFileHandle.fileHandleWithStandardOutput writeData:json];
    }
    return 0;
}
