import os
from PIL import Image

projects_dir = os.path.join(os.path.dirname(__file__), "..", "public", "projects")
extensions = (".png", ".jpg", ".jpeg")

pixel_size = 12

for root, dirs, files in os.walk(projects_dir):
    for file in files:
        if file.lower().endswith(extensions):
            path = os.path.join(root, file)
            img = Image.open(path)
            w, h = img.size
            small = img.resize((max(w // pixel_size, 1), max(h // pixel_size, 1)), Image.NEAREST)
            result = small.resize((w, h), Image.NEAREST)
            result.save(path)
            print(f"Pixelated: {path}")

print("Done.")
