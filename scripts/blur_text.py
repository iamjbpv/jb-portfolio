import os
from PIL import Image, ImageFilter
import pytesseract

pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

projects_dir = os.path.join(os.path.dirname(__file__), "..", "public", "projects")
extensions = (".png", ".jpg", ".jpeg")

padding = 3

for root, dirs, files in os.walk(projects_dir):
    for file in files:
        if file.lower().endswith(extensions):
            path = os.path.join(root, file)
            img = Image.open(path).convert("RGB")
            data = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT)

            n_boxes = len(data["level"])
            blurred_regions = []

            for i in range(n_boxes):
                if int(data["conf"][i]) > 0:
                    x = data["left"][i]
                    y = data["top"][i]
                    w = data["width"][i]
                    h = data["height"][i]

                    if w > 5 and h > 5:
                        box = (
                            max(x - padding, 0),
                            max(y - padding, 0),
                            min(x + w + padding, img.width),
                            min(y + h + padding, img.height),
                        )
                        cropped = img.crop(box)
                        blurred = cropped.filter(ImageFilter.GaussianBlur(radius=4))
                        img.paste(blurred, box)

            img.save(path)
            print(f"Blurred text: {path}")

print("Done.")
