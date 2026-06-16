import os
import json
import datetime
import requests
import xml.etree.ElementTree as ET
# pyrefly: ignore [missing-import]
from bs4 import BeautifulSoup
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "release_notes_cache.json"

def parse_html_content(content_html):
    if not content_html:
        return []
    
    soup = BeautifulSoup(content_html, 'html.parser')
    updates = []
    
    headings = soup.find_all('h3')
    
    if not headings:
        # If no headings exist, treat the whole block as a single General update
        return [{
            "type": "General",
            "content_html": str(soup).strip()
        }]
        
    for h3 in headings:
        update_type = h3.get_text(strip=True)
        
        # Collect sibling elements until the next h3
        desc_elements = []
        sibling = h3.next_sibling
        
        while sibling and sibling.name != 'h3':
            if sibling.name:
                desc_elements.append(str(sibling))
            elif isinstance(sibling, str) and sibling.strip():
                desc_elements.append(sibling.strip())
            sibling = sibling.next_sibling
            
        update_content = "".join(desc_elements).strip()
        
        updates.append({
            "type": update_type,
            "content_html": update_content
        })
        
    return updates

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
    except Exception as e:
        raise Exception(f"Failed to fetch release notes: {str(e)}")
        
    try:
        root = ET.fromstring(response.content)
        # Atom feed namespace
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title_elem = entry.find('atom:title', ns)
            id_elem = entry.find('atom:id', ns)
            updated_elem = entry.find('atom:updated', ns)
            link_elem = entry.find('atom:link[@rel="alternate"]', ns)
            content_elem = entry.find('atom:content', ns)
            
            title = title_elem.text if title_elem is not None else "Unknown Date"
            entry_id = id_elem.text if id_elem is not None else ""
            updated = updated_elem.text if updated_elem is not None else ""
            link = link_elem.get('href') if link_elem is not None else ""
            content_html = content_elem.text if content_elem is not None else ""
            
            updates = parse_html_content(content_html)
            
            entries.append({
                "date": title,
                "id": entry_id,
                "updated": updated,
                "link": link,
                "updates": updates
            })
            
        return entries
    except Exception as e:
        raise Exception(f"Failed to parse release notes XML: {str(e)}")

def get_release_notes(force_refresh=False):
    # Check if cache exists and is valid
    if not force_refresh and os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                cache_data = json.load(f)
                return cache_data.get("data", []), cache_data.get("last_fetched", "")
        except Exception:
            pass # fallback to fetch if cache reading fails
            
    # Fetch fresh data
    data = fetch_and_parse_feed()
    last_fetched = datetime.datetime.now().isoformat()
    
    # Save to cache
    try:
        with open(CACHE_FILE, 'w', encoding='utf-8') as f:
            json.dump({
                "last_fetched": last_fetched,
                "data": data
            }, f, indent=2, ensure_ascii=False)
    except Exception as e:
        print(f"Warning: Could not write cache file: {e}")
        
    return data, last_fetched

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def api_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data, last_fetched = get_release_notes(force_refresh)
        return jsonify({
            "success": True,
            "last_fetched": last_fetched,
            "data": data
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == '__main__':
    # Default to port 5000
    app.run(host='127.0.0.1', port=5000, debug=True)
