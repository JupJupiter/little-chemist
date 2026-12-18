"""Extract table data, never scripts/styles, from the supplied Fish Wiki snapshot."""
from html.parser import HTMLParser
from pathlib import Path
import json
import re


class Tables(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.row = None
        self.cell = None
        self.section = ''
        self.heading = False
        self.heading_text = ''

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'span' and 'mw-headline' in a.get('class', ''):
            self.section = a.get('id', '')
        if tag == 'tr':
            self.row = []
        if tag == 'td' and self.row is not None:
            self.cell = {'text': '', 'id': None, 'section': self.section}
        if self.cell is not None:
            if a.get('id', '').startswith('chem_'):
                self.cell['id'] = a['id'][5:]
            if tag in ('br', 'li', 'p'):
                self.cell['text'] += '\n'

    def handle_data(self, data):
        if self.cell is not None:
            self.cell['text'] += data

    def handle_endtag(self, tag):
        if tag == 'td' and self.cell is not None:
            self.cell['text'] = '\n'.join(' '.join(s.split()) for s in self.cell['text'].splitlines() if s.strip())
            self.row.append(self.cell)
            self.cell = None
        if tag == 'tr' and self.row is not None:
            if self.row:
                self.rows.append(self.row)
            self.row = None


def amounts(text):
    result, catalysts = {}, {}
    for line in text.splitlines():
        m = re.match(r'^(\d+(?:[.,]\d+)?)\s+(.+)$', line)
        if m:
            n = float(m[1].replace(',', '.'))
            name = re.sub(r'\s*\(катализатор\).*', '', m[2]).strip()
            (catalysts if 'катализатор' in line else result)[name] = n
    return result, catalysts


def extract():
    p = Tables()
    p.feed(Path('dliaii.txt').read_text(encoding='utf-8-sig'))
    records = []
    current = None
    for row in p.rows:
        if row[0]['id']:
            current = {'id': row[0]['id'], 'name': row[0]['text'], 'section': row[0]['section'], 'description': row[4]['text'] if len(row) > 4 else '', 'effects': row[5]['text'] if len(row) > 5 else '', 'variants': []}
            records.append(current)
            cells = row[1:4]
        else:
            cells = row[:3]
        if current and len(cells) == 3:
            inputs, catalysts = amounts(cells[0]['text'])
            outputs, _ = amounts(cells[2]['text'])
            action = cells[1]['text']
            if inputs and current['name'] in outputs and 'смешивание' in action:
                heat = re.search(r'(\d+(?:[.,]\d+)?)\s*(?:К|K)', action)
                current['variants'].append({'inputs': inputs, 'catalysts': catalysts, 'output': outputs[current['name']], 'action': action, 'heat': float(heat[1].replace(',', '.')) if heat else None, 'outputs': outputs})
    return records


if __name__ == '__main__':
    records = extract()
    Path('fish-data.js').write_text('// Extracted from dliaii.txt. Fish data is not verified against Wega.\nconst FISH_DATA = '+json.dumps(records, ensure_ascii=False, indent=2)+';\nif(typeof module!=="undefined") module.exports=FISH_DATA;\n', encoding='utf-8')
    for r in records:
        if r['section'] == 'Медицина':
            print(r['id'], '|', r['name'], '|', json.dumps(r['variants'], ensure_ascii=False))
    print('Total:', len(records))
