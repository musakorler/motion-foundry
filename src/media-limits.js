// A 600-second Film selection played at 0.5× can span 20 minutes.
// Bound encoded bytes separately. No path or demux options come from a user.
export const maxSourceSeconds=1200;
export const mp4=['-protocol_whitelist','file','-f','mov','-enable_drefs','0','-use_absolute_path','0'];
