Optional Local Vendor Libraries Folder
--------------------------------------
Semester Wallet runs completely without external libraries or npm installs.

For enhanced in-browser binary PDF manipulation (merge/split/rotate binary
PDF bytes directly), you may optionally download a browser UMD build of
pdf-lib (pdf-lib.min.js) and place it in this folder, then uncomment its
<script defer src="vendor/pdf-lib.min.js"></script> tag inside index.html.

For optional text extraction from uploaded binary PDFs in Question Paper
Analysis, you may similarly add pdf.min.js / pdf.worker.min.js.

Even without these optional vendor files, all A4 print layouts, diagram
packing, observation table sheets, image-to-PDF/print export, and text
question analysis work out of the box.
