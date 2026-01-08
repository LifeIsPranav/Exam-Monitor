"""
Generate icon for the application using the exact same code as the tray icon
"""
from PIL import Image, ImageDraw
from pathlib import Path

def create_icon():
    """Create icon using exact same code as create_tray_icon_image from app.py"""
    
    # Create icon sizes (Windows needs multiple sizes in .ico)
    sizes = [256, 128, 64, 48, 32, 16]
    images = []
    
    for size in sizes:
        # Create image with transparent background
        image = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(image)
        
        # EXACT same values as create_tray_icon_image method
        border_color = (28, 126, 214, 255)
        fill_color = (31, 31, 31, 255)
        corner_radius = size // 4  # Same calculation as in app.py
        border_width = max(1, int(size * 3 / 64))  # Scale border_width proportionally (3 for size 64)
        
        # Outer (border) - same as app.py
        draw.rounded_rectangle([0, 0, size-1, size-1], radius=corner_radius, fill=border_color)
        
        # Inner (fill) - same as app.py
        draw.rounded_rectangle(
            [border_width, border_width, size-1-border_width, size-1-border_width],
            radius=corner_radius-border_width,
            fill=fill_color
        )
        
        images.append(image)
    
    # Save as .ico file
    icon_path = Path(__file__).parent / "assets" / "app_icon.ico"
    icon_path.parent.mkdir(exist_ok=True)
    
    # Save with all sizes
    images[0].save(
        icon_path,
        format='ICO',
        sizes=[(s, s) for s in sizes]
    )
    
    print(f"Icon created at: {icon_path}")
    return icon_path


if __name__ == "__main__":
    create_icon()
