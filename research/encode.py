import json
import sys
from sentence_transformers import SentenceTransformer

model = SentenceTransformer(".research-models/encoder", local_files_only=True, device="cpu")
vectors = model.encode(json.load(sys.stdin), normalize_embeddings=True, show_progress_bar=False)
print(json.dumps(vectors.tolist()))
