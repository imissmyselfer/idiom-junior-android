import csv
import json
import os
import sys

# Add the idiom-junior backend to path to reuse logic if needed, 
# but we'll just implement the annotation logic here for simplicity 
# and to ensure it works in the current environment.
try:
    from pypinyin import pinyin, Style
except ImportError:
    print("pypinyin not found in current environment. Please run with the correct venv.")
    sys.exit(1)

def annotate_text(text):
    if not text:
        return []
    chars = list(text)
    # Style.BOPOMOFO gives phonetic symbols
    bp_list = pinyin(text, style=Style.BOPOMOFO, heteronym=False)
    # Style.TONE gives pinyin with marks
    py_list = pinyin(text, style=Style.TONE, heteronym=False)
    
    annotated = []
    for char, bp, py in zip(chars, bp_list, py_list):
        bopomofo = bp[0] if bp[0] != char else ""
        pinyin_val = py[0] if py[0] != char else ""
        # Handle cases where pypinyin might return the char itself for punctuation
        if bopomofo == char:
            bopomofo = ""
        if pinyin_val == char:
            pinyin_val = ""
            
        annotated.append({
            "char": char,
            "bopomofo": bopomofo,
            "pinyin": pinyin_val
        })
    return annotated

CSV_PATH = "idiom_details.csv"
JSON_PATH = "public/idioms.json"

def main():
    if not os.path.exists(CSV_PATH):
        print(f"Error: {CSV_PATH} not found.")
        return

    idioms = []
    with open(CSV_PATH, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            try:
                # Basic fields from CSV
                idiom_id = int(row['external_id'])
                name = row['name']
                bopomofo = row['bopomofo']
                pinyin_str = row['pinyin']
                meaning = row['meaning']
                tag = int(row.get('tag', 99))
                english = row.get('english', '')
                memo = row.get('memo', '')
                
                # Generate annotated name and meaning
                name_annotated = annotate_text(name)
                meaning_annotated = annotate_text(meaning)
                
                idioms.append({
                    "id": idiom_id,
                    "name": name,
                    "name_annotated": name_annotated,
                    "bopomofo": bopomofo,
                    "pinyin": pinyin_str,
                    "meaning": meaning,
                    "meaning_annotated": meaning_annotated,
                    "tag": tag,
                    "english": english,
                    "memo": memo
                })
            except Exception as e:
                print(f"Error processing row {row.get('name')}: {e}")

    # Sort by ID for consistency
    idioms.sort(key=lambda x: x['id'])

    with open(JSON_PATH, 'w', encoding='utf-8') as f:
        json.dump(idioms, f, ensure_ascii=False, indent=2)

    print(f"Successfully updated {JSON_PATH} with {len(idioms)} idioms.")

if __name__ == "__main__":
    main()
