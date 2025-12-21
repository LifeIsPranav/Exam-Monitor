"""
Software View
View for monitoring installed software.
"""

import customtkinter as ctk
import threading
from tkinter import filedialog, messagebox
from ui.theme import COLORS, FONTS, ICONS
from ui.components import ModernCard, ModernButton, SearchBar, DataTable
from core.exporter import DataExporter


class SoftwareView(ctk.CTkFrame):
    """Installed software monitoring view."""
    
    def __init__(self, parent, app):
        super().__init__(parent, fg_color="transparent")
        self.app = app
        self.all_software = []
        self.flagged_software = []
        self.filtered_software = []
        self.flagged_names = set()
        self.show_flagged_only = False
        self.is_loading = False
        
        self.setup_ui()
        # Don't block - load asynchronously after UI is shown
    
    def setup_ui(self):
        """Setup the software view UI."""
        # Main container
        container = ctk.CTkFrame(self, fg_color="transparent")
        container.pack(fill="both", expand=True, padx=30, pady=25)
        
        # Header
        header_frame = ctk.CTkFrame(container, fg_color="transparent")
        header_frame.pack(fill="x", pady=(0, 15))
        
        title = ctk.CTkLabel(
            header_frame,
            text="Installed Software",
            font=FONTS["heading_large"],
            text_color=COLORS["text_primary"]
        )
        title.pack(side="left")
        
        # Export button
        export_btn = ModernButton(
            header_frame,
            text="Export CSV",
            icon=ICONS["export"],
            command=self.export_data,
            variant="success",
            width=140
        )
        export_btn.pack(side="right", padx=(10, 0))
        
        # Refresh button
        self.refresh_btn = ModernButton(
            header_frame,
            text="Refresh",
            icon=ICONS["refresh"],
            command=self.refresh_data,
            variant="primary",
            width=120
        )
        self.refresh_btn.pack(side="right")
        
        # Controls frame
        controls_frame = ctk.CTkFrame(container, fg_color="transparent")
        controls_frame.pack(fill="x", pady=(0, 15))
        
        # Search bar
        self.search_bar = SearchBar(
            controls_frame,
            placeholder="Search software by name or publisher...",
            command=self.filter_data
        )
        self.search_bar.pack(side="left", fill="x", expand=True, padx=(0, 20))
        
        # Filter toggle
        self.filter_var = ctk.BooleanVar(value=False)
        self.filter_toggle = ctk.CTkSwitch(
            controls_frame,
            text="Show Flagged Only",
            variable=self.filter_var,
            command=self.toggle_filter,
            onvalue=True,
            offvalue=False,
            fg_color=COLORS["border_light"],
            progress_color=COLORS["accent_danger"],
            button_color=COLORS["text_muted"],
            button_hover_color=COLORS["text_secondary"]
        )
        self.filter_toggle.pack(side="right")
        
        # Stats bar
        stats_frame = ctk.CTkFrame(
            container,
            fg_color=COLORS["bg_card"],
            corner_radius=10,
            border_width=1,
            border_color=COLORS["border"]
        )
        stats_frame.pack(fill="x", pady=(0, 15))
        
        self.stats_label = ctk.CTkLabel(
            stats_frame,
            text="Click Refresh to load data...",
            font=FONTS["body"],
            text_color=COLORS["text_secondary"]
        )
        self.stats_label.pack(pady=12)
        
        # Data table
        columns = [
            ("Name", 280),
            ("Version", 120),
            ("Publisher", 250),
            ("Install Date", 100)
        ]
        
        self.table = DataTable(container, columns)
        self.table.pack(fill="both", expand=True)
    
    def refresh_data(self):
        """Refresh software data in background thread."""
        if self.is_loading:
            return
        
        self.is_loading = True
        self.stats_label.configure(text="Loading software...")
        self.refresh_btn.configure(state="disabled")
        
        # Run data loading in background thread
        thread = threading.Thread(target=self._load_data_thread, daemon=True)
        thread.start()
    
    def _load_data_thread(self):
        """Background thread to load data."""
        try:
            all_software = self.app.software_monitor.get_installed_software()
            flagged_software = self.app.software_monitor.detect_flagged_software(all_software)
            flagged_names = {s['name'].lower() for s in flagged_software}
            
            # Update UI in main thread
            self.after(0, lambda: self._on_data_loaded(all_software, flagged_software, flagged_names))
        except Exception as e:
            self.after(0, lambda: self._on_load_error(str(e)))
    
    def _on_data_loaded(self, all_software, flagged_software, flagged_names):
        """Called when data loading is complete."""
        self.all_software = all_software
        self.flagged_software = flagged_software
        self.flagged_names = flagged_names
        self.is_loading = False
        self.refresh_btn.configure(state="normal")
        self.filter_data(self.search_bar.get())
    
    def _on_load_error(self, error):
        """Called when data loading fails."""
        self.is_loading = False
        self.refresh_btn.configure(state="normal")
        self.stats_label.configure(text=f"Error: {error}")
    
    def filter_data(self, search_term=""):
        """Filter and display software."""
        if not self.all_software:
            return
            
        search_lower = search_term.lower()
        
        # Start with all or flagged only
        if self.show_flagged_only:
            software = self.flagged_software
        else:
            software = self.all_software
        
        # Apply search filter
        if search_term:
            software = [
                s for s in software
                if search_lower in s['name'].lower() or search_lower in (s['publisher'] or '').lower()
            ]
        
        self.filtered_software = software
        self.update_table()
        self.update_stats()
    
    def toggle_filter(self):
        """Toggle flagged-only filter."""
        self.show_flagged_only = self.filter_var.get()
        self.filter_data(self.search_bar.get())
    
    def update_table(self):
        """Update the data table."""
        self.table.clear()
        
        # Use batch add for better performance
        self.table.add_rows_batch(
            self.filtered_software,
            flagged_check_fn=lambda s: s['name'].lower() in self.flagged_names
        )
    
    def update_stats(self):
        """Update statistics display."""
        total = len(self.all_software)
        flagged = len(self.flagged_software)
        shown = len(self.filtered_software)
        
        self.stats_label.configure(
            text=f"Total: {total}    {ICONS['warning']} Flagged: {flagged}    Showing: {shown}"
        )
    
    def export_data(self):
        """Export software to CSV with fresh data."""
        filepath = filedialog.asksaveasfilename(
            defaultextension=".csv",
            filetypes=[("CSV files", "*.csv"), ("All files", "*.*")],
            initialfile="software_export.csv"
        )
        
        if not filepath:
            return
        
        # Show exporting message
        self.stats_label.configure(text="Exporting data, please wait...")
        self.update()
        
        # Run export in background thread
        thread = threading.Thread(
            target=self._export_thread,
            args=(filepath,),
            daemon=True
        )
        thread.start()
    
    def _export_thread(self, filepath):
        """Background thread to refresh and export data."""
        try:
            # Refresh data first
            all_software = self.app.software_monitor.get_installed_software()
            flagged_software = self.app.software_monitor.detect_flagged_software(all_software)
            flagged_names = {s['name'].lower() for s in flagged_software}
            
            # Export with flagged status
            DataExporter.export_software_to_csv(all_software, flagged_names, filepath)
            
            # Update UI in main thread
            self.after(0, lambda: self._on_export_complete(filepath, len(all_software), all_software, flagged_software, flagged_names))
        except Exception as e:
            self.after(0, lambda: self._on_export_error(str(e)))
    
    def _on_export_complete(self, filepath, count, all_software, flagged_software, flagged_names):
        """Called when export is complete."""
        # Update cached data with fresh data
        self.all_software = all_software
        self.flagged_software = flagged_software
        self.flagged_names = flagged_names
        self.filter_data(self.search_bar.get())
        
        messagebox.showinfo("Success", f"Exported {count} software to:\n{filepath}")
    
    def _on_export_error(self, error):
        """Called when export fails."""
        self.update_stats()
        messagebox.showerror("Error", f"Failed to export: {error}")
