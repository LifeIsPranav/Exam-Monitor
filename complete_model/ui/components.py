"""
Custom UI Components
Modern minimal UI widgets with glassmorphism effects.
"""

import customtkinter as ctk
import tkinter as tk
from tkinter import ttk
from ui.theme import COLORS, FONTS, SIZES, ICONS


class ModernCard(ctk.CTkFrame):
    """A modern card component with rounded corners and subtle shadow."""
    
    def __init__(self, parent, title=None, **kwargs):
        super().__init__(
            parent,
            fg_color=COLORS["bg_card"],
            corner_radius=SIZES["border_radius"],
            border_width=1,
            border_color=COLORS["border"],
            **kwargs
        )
        
        if title:
            self.title_label = ctk.CTkLabel(
                self,
                text=title,
                font=FONTS["heading_small"],
                text_color=COLORS["text_primary"],
                anchor="w"
            )
            self.title_label.pack(fill="x", padx=20, pady=(20, 12))


class StatCard(ctk.CTkFrame):
    """A statistics display card showing a value with label."""
    
    def __init__(self, parent, title, value, icon="", color=None, **kwargs):
        super().__init__(
            parent,
            fg_color=COLORS["bg_card"],
            corner_radius=SIZES["border_radius"],
            border_width=1,
            border_color=COLORS["border"],
            **kwargs
        )
        
        self.color = color or COLORS["accent_primary"]
        
        # Icon circle at top
        self.icon_frame = ctk.CTkFrame(
            self,
            fg_color=self.color,
            corner_radius=20,
            width=40,
            height=40
        )
        self.icon_frame.pack(pady=(24, 10))
        self.icon_frame.pack_propagate(False)
        
        self.icon_label = ctk.CTkLabel(
            self.icon_frame,
            text=icon,
            font=("Segoe UI", 16),
            text_color="#ffffff"
        )
        self.icon_label.place(relx=0.5, rely=0.5, anchor="center")
        
        # Value
        self.value_label = ctk.CTkLabel(
            self,
            text=str(value),
            font=("Segoe UI", 32, "bold"),
            text_color=COLORS["text_primary"]
        )
        self.value_label.pack(pady=(8, 4))
        
        # Title
        self.title_label = ctk.CTkLabel(
            self,
            text=title,
            font=FONTS["body"],
            text_color=COLORS["text_muted"]
        )
        self.title_label.pack(pady=(0, 24))
    
    def update_value(self, value, icon=""):
        """Update the displayed value."""
        self.value_label.configure(text=str(value))
        if icon:
            self.icon_label.configure(text=icon)


class ModernButton(ctk.CTkButton):
    """A modern styled button with subtle colors."""
    
    def __init__(self, parent, text, command=None, variant="primary", icon=None, **kwargs):
        colors = {
            "primary": ("#1a1a2e", "#2d2d44"),           # Dark navy
            "success": ("#40c057", "#37a74c"),           # Soft green
            "danger": ("#fa5252", "#e03e3e"),            # Soft red
            "secondary": ("#e9ecef", "#dee2e6"),         # Light gray
            "outline": ("transparent", "#f1f3f5"),       # Outline style
        }
        
        fg_color, hover_color = colors.get(variant, colors["primary"])
        
        # Text color based on variant
        text_color = "#ffffff" if variant in ["primary", "success", "danger"] else COLORS["text_primary"]
        
        button_text = f"{icon}  {text}" if icon else text
        
        super().__init__(
            parent,
            text=button_text,
            command=command,
            fg_color=fg_color,
            hover_color=hover_color,
            text_color=text_color,
            corner_radius=SIZES["border_radius"],
            height=SIZES["button_height"],
            font=FONTS["body"],
            border_width=1 if variant == "outline" else 0,
            border_color=COLORS["border"] if variant == "outline" else None,
            **kwargs
        )


class ModernEntry(ctk.CTkEntry):
    """A modern styled entry field with light theme."""
    
    def __init__(self, parent, placeholder="", **kwargs):
        super().__init__(
            parent,
            placeholder_text=placeholder,
            fg_color=COLORS["bg_light"],
            border_color=COLORS["border"],
            text_color=COLORS["text_primary"],
            placeholder_text_color=COLORS["text_muted"],
            corner_radius=SIZES["border_radius"],
            height=SIZES["button_height"],
            font=FONTS["body"],
            border_width=1,
            **kwargs
        )


class SearchBar(ctk.CTkFrame):
    """A search bar component with icon and clear button."""
    
    def __init__(self, parent, placeholder="Search...", command=None, debounce_ms=300, **kwargs):
        super().__init__(parent, fg_color="transparent", **kwargs)
        
        self.command = command
        self.debounce_ms = debounce_ms
        self._debounce_id = None
        
        # Container with border
        self.container = ctk.CTkFrame(
            self,
            fg_color=COLORS["bg_light"],
            corner_radius=SIZES["border_radius"],
            border_width=1,
            border_color=COLORS["border"]
        )
        self.container.pack(fill="x", expand=True)
        
        # Search icon label
        self.icon_label = ctk.CTkLabel(
            self.container,
            text=ICONS["search"],
            font=("Segoe UI", 14),
            text_color=COLORS["text_muted"],
            width=40
        )
        self.icon_label.pack(side="left", padx=(10, 0))
        
        # Entry field - clean look without extra border
        self.entry = ctk.CTkEntry(
            self.container,
            placeholder_text=placeholder,
            fg_color="transparent",
            border_width=0,
            text_color=COLORS["text_primary"],
            placeholder_text_color=COLORS["text_muted"],
            font=FONTS["body"],
            height=36
        )
        self.entry.pack(side="left", fill="x", expand=True, padx=5)
        self.entry.bind("<Return>", self._on_search)
        self.entry.bind("<KeyRelease>", self._on_key_release)
        
        # Clear button
        self.clear_btn = ctk.CTkButton(
            self.container,
            text=ICONS["clear"],
            width=32,
            height=32,
            fg_color="transparent",
            hover_color=COLORS["bg_medium"],
            text_color=COLORS["text_muted"],
            corner_radius=8,
            command=self.clear
        )
        self.clear_btn.pack(side="right", padx=5)
    
    def _on_search(self, event=None):
        """Immediate search on Enter key."""
        # Cancel any pending debounced search
        if self._debounce_id:
            self.after_cancel(self._debounce_id)
            self._debounce_id = None
        if self.command:
            self.command(self.get())
    
    def _on_key_release(self, event=None):
        """Debounced search - waits until user stops typing."""
        # Cancel previous pending search
        if self._debounce_id:
            self.after_cancel(self._debounce_id)
        
        # Schedule new search after debounce delay
        self._debounce_id = self.after(self.debounce_ms, self._do_search)
    
    def _do_search(self):
        """Execute the actual search."""
        self._debounce_id = None
        if self.command:
            self.command(self.get())
    
    def get(self):
        return self.entry.get()
    
    def clear(self):
        # Cancel any pending search
        if self._debounce_id:
            self.after_cancel(self._debounce_id)
            self._debounce_id = None
        self.entry.delete(0, "end")
        if self.command:
            self.command("")


class DataTable(ctk.CTkFrame):
    """A fast data table using ttk.Treeview with light theme styling."""
    
    def __init__(self, parent, columns, **kwargs):
        super().__init__(
            parent,
            fg_color=COLORS["bg_card"],
            corner_radius=SIZES["border_radius"],
            border_width=1,
            border_color=COLORS["border"],
        )
        
        self.columns = columns
        self.column_keys = [col[0].lower().replace(" ", "_") for col in columns]
        self.flagged_items = set()
        
        # Configure style for treeview - light theme
        self.style = ttk.Style()
        self.style.theme_use("clam")
        
        # Configure treeview colors for light theme
        self.style.configure(
            "Custom.Treeview",
            background="#ffffff",
            foreground=COLORS["text_secondary"],
            fieldbackground="#ffffff",
            borderwidth=0,
            font=("Segoe UI", 11),
            rowheight=36
        )
        self.style.configure(
            "Custom.Treeview.Heading",
            background=COLORS["bg_light"],
            foreground=COLORS["text_primary"],
            font=("Segoe UI", 11, "bold"),
            borderwidth=0,
            relief="flat"
        )
        self.style.map(
            "Custom.Treeview",
            background=[("selected", "#e7f5ff")],
            foreground=[("selected", COLORS["text_primary"])]
        )
        self.style.map(
            "Custom.Treeview.Heading",
            background=[("active", COLORS["border_light"])]
        )
        
        # Create treeview with scrollbar
        self.tree_frame = ctk.CTkFrame(self, fg_color="transparent")
        self.tree_frame.pack(fill="both", expand=True, padx=5, pady=5)
        
        # Scrollbar
        self.scrollbar = ttk.Scrollbar(self.tree_frame, orient="vertical")
        self.scrollbar.pack(side="right", fill="y")
        
        # Treeview
        col_ids = [f"col{i}" for i in range(len(columns))]
        self.tree = ttk.Treeview(
            self.tree_frame,
            columns=col_ids,
            show="headings",
            style="Custom.Treeview",
            yscrollcommand=self.scrollbar.set
        )
        self.tree.pack(fill="both", expand=True)
        self.scrollbar.config(command=self.tree.yview)
        
        # Configure columns
        for i, (col_name, width) in enumerate(columns):
            col_id = f"col{i}"
            self.tree.heading(col_id, text=col_name, anchor="w")
            self.tree.column(col_id, width=width, minwidth=50, anchor="w")
        
        # Tag for flagged rows
        self.tree.tag_configure("flagged", foreground=COLORS["accent_danger"], background=COLORS["row_flagged"])
        self.tree.tag_configure("normal", foreground=COLORS["text_secondary"])
    
    def clear(self):
        """Clear all data rows."""
        for item in self.tree.get_children():
            self.tree.delete(item)
        self.flagged_items.clear()
    
    def add_row(self, data, flagged=False, tag=None):
        """Add a row of data."""
        values = []
        for key in self.column_keys:
            value = data.get(key, "")
            if isinstance(value, float):
                value = f"{value:.2f}"
            # Truncate long text
            value = str(value)[:80] if value else ""
            values.append(value)
        
        row_tag = "flagged" if flagged else "normal"
        item_id = self.tree.insert("", "end", values=values, tags=(row_tag,))
        
        if flagged:
            self.flagged_items.add(item_id)
        
        return item_id
    
    def add_rows_batch(self, data_list, flagged_check_fn=None):
        """Add multiple rows at once for better performance."""
        for data in data_list:
            flagged = flagged_check_fn(data) if flagged_check_fn else False
            self.add_row(data, flagged=flagged)
    
    def get_selected(self):
        """Get selected row data."""
        selection = self.tree.selection()
        if selection:
            item = self.tree.item(selection[0])
            return dict(zip(self.column_keys, item['values']))
        return None


class SidebarButton(ctk.CTkButton):
    """A sidebar navigation button with modern styling."""
    
    def __init__(self, parent, text, icon="", command=None, active=False, **kwargs):
        self.active = active
        
        super().__init__(
            parent,
            text=f"    {icon}    {text}",
            command=command,
            fg_color=COLORS["sidebar_active"] if active else "transparent",
            hover_color=COLORS["sidebar_hover"],
            text_color=COLORS["sidebar_text"],
            anchor="w",
            corner_radius=10,
            height=48,
            font=("Segoe UI", 12),
            **kwargs
        )
    
    def set_active(self, active):
        """Set button active state."""
        self.active = active
        if active:
            self.configure(fg_color=COLORS["sidebar_active"])
        else:
            self.configure(fg_color="transparent")


class StatusBadge(ctk.CTkLabel):
    """A status badge component with subtle styling."""
    
    def __init__(self, parent, text, status="normal", **kwargs):
        colors = {
            "normal": ("#e7f5ff", "#228be6"),      # Light blue bg, blue text
            "success": ("#d3f9d8", "#37b24d"),     # Light green bg, green text
            "warning": ("#fff3bf", "#f59f00"),     # Light yellow bg, orange text
            "danger": ("#ffe3e3", "#fa5252"),      # Light red bg, red text
        }
        
        bg_color, text_color = colors.get(status, colors["normal"])
        
        super().__init__(
            parent,
            text=f"  {text}  ",
            font=("Segoe UI", 10, "bold"),
            fg_color=bg_color,
            text_color=text_color,
            corner_radius=6,
            **kwargs
        )
