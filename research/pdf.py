import sys
from io import BytesIO
from pypdf import PdfReader

reader = PdfReader(BytesIO(sys.stdin.buffer.read()))
if reader.is_encrypted or len(reader.pages) > 500:
    raise ValueError()
text = "\n".join(page.extract_text() for page in reader.pages)
if not text.strip():
    raise ValueError()
sys.stdout.buffer.write(text.encode("utf-8"))
