# BigQuery Release Notes Explorer

A beautiful, responsive web application built with **Python Flask** and **Vanilla HTML, JavaScript, and CSS** to browse, search, and tweet Google Cloud BigQuery release notes.

## Features
- **Live Stream timeline**: Real-time parsing of Google Cloud's BigQuery release notes Atom feed.
- **Granular updates breakdown**: HTML entries are parsed using BeautifulSoup to isolate individual feature/breaking/announcement updates.
- **Filters and Search**: Search or filter updates by tag category.
- **Twitter/X Integration**: Share single updates or compile multiple selected updates into a single bulleted tweet with an in-app composer modal, live preview, and character counter.
- **Copy Actions**: Copy raw updates.
- **Caching**: Local JSON cache prevents rate-limiting.

## How to Run

1. **Activate Virtual Environment & Install Dependencies**:
   ```powershell
   python -m venv venv
   .\venv\Scripts\pip install -r requirements.txt
   ```

2. **Run Server**:
   ```powershell
   .\venv\Scripts\python app.py
   ```

3. **Open App**:
   Navigate to `http://127.0.0.1:5000` in your browser.
