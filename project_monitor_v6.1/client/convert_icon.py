"""
Convert icon.png to app_icon.ico with multiple sizes for Windows
"""
from PIL import Image
from pathlib import Path

def convert_icon():
    """Convert PNG icon to ICO with multiple sizes"""
    
    # Load the PNG image
    icon_path = Path(__file__).parent / "assets" / "icon.png"
    
    if not icon_path.exists():
        print(f"Error: {icon_path} not found!")
        return
    
    # Open the image
    img = Image.open(icon_path)
    
    # Convert to RGBA if not already
    if img.mode != 'RGBA':
        img = img.convert('RGBA')
    
    # If image is not square, make it square with transparent background
    width, height = img.size
    if width != height:
        # Create square canvas with transparent background
        max_size = max(width, height)
        square_img = Image.new('RGBA', (max_size, max_size), (0, 0, 0, 0))
        # Paste original image centered
        offset = ((max_size - width) // 2, (max_size - height) // 2)
        square_img.paste(img, offset)
        img = square_img
    
    # Create different sizes
    sizes = [256, 128, 64, 48, 32, 16]
    images = []
    
    for size in sizes:
        # Resize maintaining aspect ratio and quality
        resized = img.resize((size, size), Image.Resampling.LANCZOS)
        images.append(resized)
    
    # Save as .ico file
    output_path = Path(__file__).parent / "assets" / "app_icon.ico"
    
    # Save with all sizes
    images[0].save(
        output_path,
        format='ICO',
        sizes=[(s, s) for s in sizes]
    )
    
    print(f"✓ Icon converted successfully!")
    print(f"  Input:  {icon_path}")
    print(f"  Output: {output_path}")
    return output_path


if __name__ == "__main__":
    convert_icon()
