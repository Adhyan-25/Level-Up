"""Find a reviewed definition without printing the full catalog or loading a tool."""
import argparse
import json
from pathlib import Path

GUIDE = Path(__file__).resolve().parents[1] / 'public/research/skill-guide.html'


def records():
    source = GUIDE.read_text(encoding='utf8')
    return json.loads(source.split('<script type="application/json" id="records">', 1)[1].split('</script>', 1)[0])


def search(rows, query, source=None):
    words = query.casefold().split()
    for row in rows:
        if source and row['stack'].casefold() != source.casefold():
            continue
        text = ' '.join(row[k] for k in ('name', 'group', 'purpose', 'stack')).casefold()
        if all(word in text for word in words):
            yield row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('query')
    parser.add_argument('--source')
    parser.add_argument('--show', action='store_true', help='Require one exact name and return its source and checks')
    args = parser.parse_args()
    matches = list(search(records(), args.query, args.source))
    if args.show:
        exact = [row for row in matches if row['name'].casefold()==args.query.casefold()]
        if len(exact) != 1:
            parser.error('Choose a unique name and --source from the search results.')
        print(json.dumps(exact[0], ensure_ascii=True, indent=2))
    else:
        for row in matches[:12]:
            print(row['stack'],row['name'],row['group'],sep=' / ')
        if len(matches)>12:
            print(len(matches)-12,'more entries. Narrow the query or use --source.')
        if not matches:
            print('No matches.')


if __name__=='__main__':
    main()
