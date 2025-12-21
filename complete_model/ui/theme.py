"""
Theme Configuration
Modern minimal light theme with glassmorphism effects.
"""

# Color Palette - Modern Light/Glass Theme
COLORS = {
    # Background colors - soft whites and grays
    "bg_dark": "#f8f9fa",
    "bg_medium": "#ffffff",
    "bg_light": "#f1f3f5",
    "bg_card": "#ffffff",
    "bg_glass": "#ffffff",
    
    # Accent colors - refined and minimal
    "accent_primary": "#1a1a2e",      # Dark navy for primary actions
    "accent_secondary": "#343a40",     # Dark gray
    "accent_success": "#40c057",       # Soft green
    "accent_warning": "#fd7e14",       # Orange
    "accent_danger": "#fa5252",        # Soft red
    
    # Text colors
    "text_primary": "#1a1a2e",
    "text_secondary": "#495057",
    "text_muted": "#868e96",
    
    # Border colors - subtle
    "border": "#e9ecef",
    "border_light": "#dee2e6",
    
    # Status colors
    "status_running": "#40c057",
    "status_flagged": "#fa5252",
    "status_normal": "#228be6",
    
    # Row highlight colors
    "row_flagged": "#fff5f5",
    "row_selected": "#e7f5ff",
    
    # Sidebar
    "sidebar_bg": "#1a1a2e",
    "sidebar_text": "#ffffff",
    "sidebar_hover": "#2d2d44",
    "sidebar_active": "#3d3d5c",
}

# Font Configuration
FONTS = {
    "heading_large": ("Segoe UI", 26, "bold"),
    "heading_medium": ("Segoe UI", 18, "bold"),
    "heading_small": ("Segoe UI", 13, "bold"),
    "body": ("Segoe UI", 12),
    "body_small": ("Segoe UI", 11),
    "monospace": ("Consolas", 11),
}

# Sizes
SIZES = {
    "padding_small": 5,
    "padding_medium": 10,
    "padding_large": 20,
    "border_radius": 12,
    "button_height": 40,
    "sidebar_width": 240,
}

# Modern Icons (Unicode symbols that look cleaner)
ICONS = {
    "dashboard": "◐",
    "processes": "⬡",
    "software": "▦",
    "settings": "◎",
    "refresh": "↻",
    "export": "↗",
    "add": "+",
    "remove": "×",
    "search": "⌕",
    "clear": "×",
    "warning": "◈",
    "success": "◉",
    "arrow_right": "→",
}
