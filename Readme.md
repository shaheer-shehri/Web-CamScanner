# WebCamScanner

WebCamScanner is a full-stack document scanning application that captures pages from a webcam, auto-detects document boundaries, corrects perspective and tilt, enhances readability, and exports multi-page PDFs.

## Project Description

This project combines a FastAPI image-processing backend with a Next.js frontend to provide a practical scanning workflow:

- Automatic page corner detection with confidence scoring
- Manual corner adjustment when auto-detection is uncertain
- Perspective correction and deskew for readable output
- Multiple output filters for balanced, color, and text-first scans
- Multi-page PDF generation from processed images

## Tech Stack

- Backend: Python, FastAPI, OpenCV, NumPy, Pillow, SciPy, img2pdf
- Frontend: Next.js, React, Axios, Tailwind CSS, react-webcam

## Repository Structure

```
WebCamScanner/
├─ backend/
│  ├─ main.py
│  └─ processor.py
├─ frontend/
│  ├─ package.json
│  └─ src/
│     ├─ app/page.js
│     └─ components/ManualCrop.js
├─ requirements.txt
└─ Readme.md
```

## Backend Modules

- `backend/main.py`
    - FastAPI app and REST endpoints
    - Upload handling and response formatting
    - Scan, corner-detect, and PDF generation APIs

- `backend/processor.py`
    - Core computer vision pipeline
    - Corner detection and contour scoring
    - Perspective warp, auto-deskew, border trim
    - Filter pipelines for different scan styles

## Frontend Modules

- `frontend/src/app/page.js`
    - Main scanner workflow UI
    - Auto-detect to auto-process or manual fallback
    - Gallery management and PDF export

- `frontend/src/components/ManualCrop.js`
    - Interactive 4-corner crop editor
    - Horizontal and vertical tilt controls
    - Coordinate mapping between display and original image

## API Endpoints

- `GET /` - Health and basic API info
- `POST /scan` - Simple scan pipeline
- `POST /detect-corners` - Corner detection with confidence
- `POST /scan-pro` - Advanced scan with optional manual corners and tilt controls
- `POST /generate-pdf` - Generate PDF from multiple processed images

## Installation (After Git Pull)

1. Clone and enter the repository.

```bash
git clone <your-repo-url>
cd WebCamScanner
```

2. Create and activate a Python virtual environment.

Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

3. Install backend dependencies.

```bash
pip install -r requirements.txt
```

4. Install frontend dependencies.

```bash
cd frontend
npm install
cd ..
```

## Run the Project

Open two terminals.

Terminal 1 (backend):

```bash
cd backend
python main.py
```

Terminal 2 (frontend):

```bash
cd frontend
npm run dev
```

Then open `http://localhost:3000` in your browser.

## Production Build (Frontend)

```bash
cd frontend
npm run build
npm run start
```

## Git Hygiene

This repository includes a root `.gitignore` for:

- Python caches and virtual environments
- Next.js build artifacts and dependencies
- Local environment files and logs

Before pushing, verify ignored files are not staged:

```bash
git status
```

## Notes for Contributors

- Keep API contracts in `backend/main.py` stable for frontend compatibility.
- Add reusable processing helpers in `backend/processor.py` with clear docstrings.
- Prefer structured logging over debug `print` statements.
- Test both auto-crop and manual-crop flows after CV changes.