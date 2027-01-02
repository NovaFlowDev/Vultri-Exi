import json
import sys
from sentence_transformers import SentenceTransformer

model = SentenceTransformer(".research-models/encoder", local_files_only=True, device="cpu", model_kwargs={"use_kernels": False})
vectors = model.encode(json.load(sys.stdin), normalize_embeddings=True, show_progress_bar=False)
print(json.dumps(vectors.tolist()))
