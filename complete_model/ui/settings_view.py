"""
Settings View
View for managing flagged programs and software.
"""

import customtkinter as ctk
from tkinter import messagebox
from ui.theme import COLORS, FONTS, ICONS
from ui.components import ModernCard, ModernButton, ModernEntry


class SettingsView(ctk.CTkFrame):
    """Settings and flagged items management view."""
    
    def __init__(self, parent, app):
        super().__init__(parent, fg_color="transparent")
        self.app = app
        
        self.setup_ui()
        self.refresh_lists()
    
    def setup_ui(self):
        """Setup the settings view UI."""
        # Main container
        container = ctk.CTkFrame(self, fg_color="transparent")
        container.pack(fill="both", expand=True, padx=30, pady=25)
        
        # Header
        header = ctk.CTkLabel(
            container,
            text="Settings",
            font=FONTS["heading_large"],
            text_color=COLORS["text_primary"],
            anchor="w"
        )
        header.pack(fill="x", pady=(0, 5))
        
        subtitle = ctk.CTkLabel(
            container,
            text="Manage flagged programs and software",
            font=FONTS["body"],
            text_color=COLORS["text_muted"],
            anchor="w"
        )
        subtitle.pack(fill="x", pady=(0, 25))
        
        # Main container with two columns
        main_container = ctk.CTkFrame(container, fg_color="transparent")
        main_container.pack(fill="both", expand=True)
        main_container.grid_columnconfigure((0, 1), weight=1)
        main_container.grid_rowconfigure(0, weight=1)
        
        # Left column - Flagged Programs
        self.setup_programs_section(main_container)
        
        # Right column - Flagged Software
        self.setup_software_section(main_container)
    
    def setup_programs_section(self, parent):
        """Setup the flagged programs section."""
        card = ModernCard(parent, title="Flagged Programs (Processes)")
        card.grid(row=0, column=0, padx=(0, 10), pady=0, sticky="nsew")
        
        # Add entry
        add_frame = ctk.CTkFrame(card, fg_color="transparent")
        add_frame.pack(fill="x", padx=20, pady=(0, 15))
        
        self.program_entry = ModernEntry(
            add_frame,
            placeholder="Enter program name (e.g., discord.exe)"
        )
        self.program_entry.pack(side="left", fill="x", expand=True, padx=(0, 10))
        
        add_btn = ModernButton(
            add_frame,
            text="Add",
            icon=ICONS["add"],
            command=self.add_program,
            variant="success",
            width=90
        )
        add_btn.pack(side="right")
        
        # List
        list_frame = ctk.CTkScrollableFrame(
            card,
            fg_color=COLORS["bg_light"],
            corner_radius=10
        )
        list_frame.pack(fill="both", expand=True, padx=20, pady=(0, 20))
        
        self.programs_list_frame = list_frame
    
    def setup_software_section(self, parent):
        """Setup the flagged software section."""
        card = ModernCard(parent, title="Flagged Software (Installed)")
        card.grid(row=0, column=1, padx=(10, 0), pady=0, sticky="nsew")
        
        # Add entry
        add_frame = ctk.CTkFrame(card, fg_color="transparent")
        add_frame.pack(fill="x", padx=20, pady=(0, 15))
        
        self.software_entry = ModernEntry(
            add_frame,
            placeholder="Enter software name (e.g., teamviewer)"
        )
        self.software_entry.pack(side="left", fill="x", expand=True, padx=(0, 10))
        
        add_btn = ModernButton(
            add_frame,
            text="Add",
            icon=ICONS["add"],
            command=self.add_software,
            variant="success",
            width=90
        )
        add_btn.pack(side="right")
        
        # List
        list_frame = ctk.CTkScrollableFrame(
            card,
            fg_color=COLORS["bg_light"],
            corner_radius=10
        )
        list_frame.pack(fill="both", expand=True, padx=20, pady=(0, 20))
        
        self.software_list_frame = list_frame
    
    def refresh_lists(self):
        """Refresh both lists."""
        self.refresh_programs_list()
        self.refresh_software_list()
    
    def refresh_programs_list(self):
        """Refresh the programs list display."""
        # Clear existing items
        for widget in self.programs_list_frame.winfo_children():
            widget.destroy()
        
        # Add items
        programs = self.app.process_monitor.flagged_programs
        
        if not programs:
            empty_label = ctk.CTkLabel(
                self.programs_list_frame,
                text="No flagged programs",
                font=FONTS["body"],
                text_color=COLORS["text_muted"]
            )
            empty_label.pack(pady=20)
        else:
            for program in programs:
                self.create_list_item(self.programs_list_frame, program, "program")
    
    def refresh_software_list(self):
        """Refresh the software list display."""
        # Clear existing items
        for widget in self.software_list_frame.winfo_children():
            widget.destroy()
        
        # Add items
        software = self.app.software_monitor.flagged_software
        
        if not software:
            empty_label = ctk.CTkLabel(
                self.software_list_frame,
                text="No flagged software",
                font=FONTS["body"],
                text_color=COLORS["text_muted"]
            )
            empty_label.pack(pady=20)
        else:
            for item in software:
                self.create_list_item(self.software_list_frame, item, "software")
    
    def create_list_item(self, parent, name, item_type):
        """Create a list item with delete button."""
        item_frame = ctk.CTkFrame(
            parent,
            fg_color=COLORS["bg_card"],
            corner_radius=8,
            border_width=1,
            border_color=COLORS["border"]
        )
        item_frame.pack(fill="x", pady=3, padx=3)
        
        label = ctk.CTkLabel(
            item_frame,
            text=name,
            font=FONTS["body"],
            text_color=COLORS["text_primary"],
            anchor="w"
        )
        label.pack(side="left", fill="x", expand=True, padx=12, pady=10)
        
        delete_btn = ctk.CTkButton(
            item_frame,
            text=ICONS["remove"],
            width=32,
            height=32,
            fg_color="transparent",
            hover_color="#ffe3e3",
            text_color=COLORS["accent_danger"],
            corner_radius=6,
            command=lambda: self.delete_item(name, item_type)
        )
        delete_btn.pack(side="right", padx=8, pady=6)
    
    def add_program(self):
        """Add a program to the flagged list."""
        name = self.program_entry.get().strip()
        if name:
            if self.app.process_monitor.add_flagged_program(name):
                self.program_entry.delete(0, "end")
                self.refresh_programs_list()
                messagebox.showinfo("Success", f"Added '{name}' to flagged programs.")
            else:
                messagebox.showwarning("Warning", f"'{name}' is already in the list.")
        else:
            messagebox.showwarning("Warning", "Please enter a program name.")
    
    def add_software(self):
        """Add software to the flagged list."""
        name = self.software_entry.get().strip()
        if name:
            if self.app.software_monitor.add_flagged_software(name):
                self.software_entry.delete(0, "end")
                self.refresh_software_list()
                messagebox.showinfo("Success", f"Added '{name}' to flagged software.")
            else:
                messagebox.showwarning("Warning", f"'{name}' is already in the list.")
        else:
            messagebox.showwarning("Warning", "Please enter a software name.")
    
    def delete_item(self, name, item_type):
        """Delete an item from the flagged list."""
        if messagebox.askyesno("Confirm Delete", f"Remove '{name}' from flagged list?"):
            if item_type == "program":
                self.app.process_monitor.remove_flagged_program(name)
                self.refresh_programs_list()
            else:
                self.app.software_monitor.remove_flagged_software(name)
                self.refresh_software_list()
