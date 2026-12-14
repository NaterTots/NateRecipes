"""Verify browser-parity.mjs output with PyMuPDF."""
from pathlib import Path
import sys
import fitz

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'artifacts')
cards = ['classic-deviled-eggs','honey-berbere-carrots','lemon-thyme-chicken',
         'sous-vide-potatoes','squash-arugula-salad']
for name in cards + ['thanksgiving-groceries','long','with-notes','excluded','pantry-excluded']:
    with fitz.open(root / (name + '.pdf')) as doc:
        text = ''.join(p.get_text() for p in doc)
        assert len(text) > 300
        assert 'Print / Save PDF' not in text and 'Add to grocery list' not in text
        if name in cards:
            assert len(doc) == 1
        if name == 'long':
            assert len(doc) > 1 and 'Step 55' in text
        assert ('Half the berbere worked better.' in text) == (name == 'with-notes')
        if name == 'pantry-excluded':
            assert 'chickpeas' not in text and 'heavy cream' not in text
        if name in ['thanksgiving-groceries','excluded']:
            assert '□' in text and 'Dairy & eggs' in text
            assert ('heavy cream' in text) == (name == 'thanksgiving-groceries')
        for page in doc:
            assert abs(page.rect.width-612)<1 and abs(page.rect.height-792)<1
            for b in page.get_text('blocks'):
                assert b[0]>=0 and b[1]>=0 and b[2]<=613 and b[3]<=793, (name, b[:4])
        print('PASS',name,len(doc),'Letter pages')

