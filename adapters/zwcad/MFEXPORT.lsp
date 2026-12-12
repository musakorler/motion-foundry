;;; Motion Foundry | experimental ZWCAD AutoLISP exporter
;;; APPLOAD this file, switch to Model, run MFEXPORT, pick one outline.
;;; The exchange file contains the original XY coordinates and units. Keep it
;;; private. The importer checks scale, simplicity and area before modelling.
;;; No drawing edits, commands, network calls, or system variable changes.

(defun mf:problem (data / tag normal layout count v points issue)
  (setq normal (assoc 210 data)
        layout (assoc 410 data)
        count  (cdr (assoc 90 data)))
  (cond
    ((/= (cdr (assoc 0 data)) "LWPOLYLINE")
     "Select a lightweight polyline directly in model space.")
    ((or (and (assoc 67 data) (/= 0 (cdr (assoc 67 data))))
         (and layout (/= (strcase (cdr layout)) (strcase (getvar "CTAB")))))
     "Select the outline on the Model tab.")
    ((not (member (cdr (assoc 70 data)) '(1 129)))
     "The polyline must have its Closed flag set.")
    ((or (not (numberp count)) (< count 3) (> count 512))
     "Use an outline with 3 to 512 vertices.")
    ((and normal (not (equal (cdr normal) '(0.0 0.0 1.0))))
     "The extrusion axis must be positive world Z.")
    (T
     (foreach tag data
       (cond
         ((= (car tag) 10)
          (setq v (cdr tag))
          (if (or (/= (length v) 2) (not (numberp (car v)))
                  (not (numberp (cadr v))) (member v points))
            (setq issue "Use distinct XY points without a repeated closing point."))
          (setq points (cons v points)))
         ((and (member (car tag) '(30 38 39 40 41 42 43))
               (/= (cdr tag) 0.0))
          (setq issue "Use straight edges and zero width, elevation and thickness."))))
     (if (= (length points) count) issue "Inconsistent vertex count."))))

(defun mf:decimal (value)
  (vl-string-translate "," "." (rtos value 2 12)))

(defun mf:write (stream units data / line tag)
  (foreach line
    (list "0" "SECTION" "2" "HEADER" "9" "$ACADVER" "1" "AC1015"
          "9" "$INSUNITS" "70" (itoa units) "0" "ENDSEC"
          "0" "SECTION" "2" "ENTITIES" "0" "LWPOLYLINE" "5" "A1"
          "100" "AcDbEntity" "8" "MF-OUTLINE" "100" "AcDbPolyline"
          "90" (itoa (cdr (assoc 90 data))) "70" "1")
    (write-line line stream))
  (foreach tag data
    (if (= (car tag) 10)
      (progn
        (write-line "10" stream)
        (write-line (mf:decimal (cadr tag)) stream)
        (write-line "20" stream)
        (write-line (mf:decimal (caddr tag)) stream))))
  (foreach line '("0" "ENDSEC" "0" "EOF") (write-line line stream)))

(defun c:MFEXPORT (/ *error* units pick data issue dest folder scratch stream)
  (defun *error* (msg)
    (if stream (close stream))
    (if scratch (vl-file-delete scratch))
    (princ (strcat "\nMFEXPORT stopped. " msg))
    (princ))
  (setq units (getvar "INSUNITS"))
  (cond
    ((/= 1 (getvar "TILEMODE")) (princ "\nSwitch to the Model tab first."))
    ((not (member units '(2 4 5 6)))
     (princ "\nCheck drawing units. Supported INSUNITS values are 2 (ft), 4 (mm), 5 (cm), 6 (m)."))
    ((not (setq pick (entsel "\nPick one closed building footprint in Model: ")))
     (princ "\nNo outline selected."))
    ((not (setq data (entget (car pick)))) (princ "\nCannot read the selected entity."))
    ((setq issue (mf:problem data)) (princ (strcat "\n" issue)))
    ((not (setq dest (getfiled "New private footprint DXF" "footprint.dxf" "dxf" 129)))
     (princ "\nExport cancelled."))
    ((or (not (setq folder (vl-filename-directory dest)))
         (not (vl-filename-extension dest))
         (/= (strcase (vl-filename-extension dest)) ".DXF"))
     (princ "\nChoose a local DXF file."))
    ((findfile dest) (princ "\nFile already exists. Choose a new name."))
    (T
     ;; Only a unique sidecar is written. Rename refuses an existing target.
     (setq scratch (vl-filename-mktemp "mfxy" folder ".tmp"))
     (if (and scratch (setq stream (open scratch "w")))
       (progn
         (mf:write stream units data)
         (close stream)
         (setq stream nil)
         (if (vl-file-rename scratch dest)
           (progn
             (setq scratch nil)
             (princ "\nFootprint exported. Verify scale and area in Motion Foundry."))
           (progn
             (vl-file-delete scratch)
             (setq scratch nil)
             (princ "\nCannot create the DXF. Check permissions and choose an unused name."))))
       (princ "\nCannot create the temporary output file."))))
  (princ))

(princ "\nMotion Foundry experimental exporter loaded. Run MFEXPORT on the Model tab.")
(princ)
