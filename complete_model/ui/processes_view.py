"""
Processes View
View for monitoring running processes.
"""

import customtkinter as ctk
import threading
from tkinter import filedialog, messagebox
from ui.theme import COLORS, FONTS, ICONS
from ui.components import ModernCard, ModernButton, SearchBar, DataTable
from core.exporter import DataExporter


class ProcessesView(ctk.CTkFrame):
    """Processes monitoring view."""
    
    def __init__(self, parent, app):
        super().__init__(parent, fg_color="transparent")
        self.app = app
        self.all_processes = []
        self.flagged_processes = []
        self.filtered_processes = []
        self.flagged_pids = set()
        self.show_flagged_only = False
        self.is_loading = False
        
        self.setup_ui()
        # Don't block - load asynchronously after UI is shown
    
    def setup_ui(self):
        """Setup the processes view UI."""
        # Main container
        container = ctk.CTkFrame(self, fg_color="transparent")
        container.pack(fill="both", expand=True, padx=30, pady=25)
        
        # Header
        header_frame = ctk.CTkFrame(container, fg_color="transparent")
        header_frame.pack(fill="x", pady=(0, 15))
        
        title = ctk.CTkLabel(
            header_frame,
            text="Running Processes",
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
            placeholder="Search processes by name or path...",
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
            ("PID", 80),
            ("Name", 250),
            ("Status", 100),
            ("Exe", 450)
        ]
        
        self.table = DataTable(container, columns)
        self.table.pack(fill="both", expand=True)
    
    def refresh_data(self):
        """Refresh process data in background thread."""
        if self.is_loading:
            return
        
        self.is_loading = True
        self.stats_label.configure(text="⏳ Loading processes...")
        self.refresh_btn.configure(state="disabled")
        
        # Run data loading in background thread
        thread = threading.Thread(target=self._load_data_thread, daemon=True)
        thread.start()
    
    def _load_data_thread(self):
        """Background thread to load data."""
        try:
            all_processes = self.app.process_monitor.get_all_processes()
            flagged_processes = self.app.process_monitor.detect_flagged_processes(all_processes)
            flagged_pids = {p['pid'] for p in flagged_processes}
            
            # Update UI in main thread
            self.after(0, lambda: self._on_data_loaded(all_processes, flagged_processes, flagged_pids))
        except Exception as e:
            self.after(0, lambda: self._on_load_error(str(e)))
    
    def _on_data_loaded(self, all_processes, flagged_processes, flagged_pids):
        """Called when data loading is complete."""
        self.all_processes = all_processes
        self.flagged_processes = flagged_processes
        self.flagged_pids = flagged_pids
        self.is_loading = False
        self.refresh_btn.configure(state="normal")
        self.filter_data(self.search_bar.get())
    
    def _on_load_error(self, error):
        """Called when data loading fails."""
        self.is_loading = False
        self.refresh_btn.configure(state="normal")
        self.stats_label.configure(text=f"Error: {error}")
    
    def filter_data(self, search_term=""):
        """Filter and display processes."""
        if not self.all_processes:
            return
            
        search_lower = search_term.lower()
        
        # Start with all or flagged only
        if self.show_flagged_only:
            processes = self.flagged_processes
        else:
            processes = self.all_processes
        
        # Apply search filter
        if search_term:
            processes = [
                p for p in processes
                if search_lower in p['name'].lower() or search_lower in p['exe'].lower()
            ]
        
        self.filtered_processes = processes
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
            self.filtered_processes,
            flagged_check_fn=lambda p: p['pid'] in self.flagged_pids
        )
    
    def update_stats(self):
        """Update statistics display."""
        total = len(self.all_processes)
        flagged = len(self.flagged_processes)
        shown = len(self.filtered_processes)
        
        self.stats_label.configure(
            text=f"Total: {total}    {ICONS['warning']} Flagged: {flagged}    Showing: {shown}"
        )
    
    def export_data(self):
        """Export processes to CSV with fresh data."""
        filepath = filedialog.asksaveasfilename(
            defaultextension=".csv",
            filetypes=[("CSV files", "*.csv"), ("All files", "*.*")],
            initialfile="processes_export.csv"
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
            all_processes = self.app.process_monitor.get_all_processes()
            flagged_processes = self.app.process_monitor.detect_flagged_processes(all_processes)
            flagged_pids = {p['pid'] for p in flagged_processes}
            
            # Export with flagged status
            DataExporter.export_processes_to_csv(all_processes, flagged_pids, filepath)
            
            # Update UI in main thread
            self.after(0, lambda: self._on_export_complete(filepath, len(all_processes), all_processes, flagged_processes, flagged_pids))
        except Exception as e:
            self.after(0, lambda: self._on_export_error(str(e)))
    
    def _on_export_complete(self, filepath, count, all_processes, flagged_processes, flagged_pids):
        """Called when export is complete."""
        # Update cached data with fresh data
        self.all_processes = all_processes
        self.flagged_processes = flagged_processes
        self.flagged_pids = flagged_pids
        self.filter_data(self.search_bar.get())
        
        messagebox.showinfo("Success", f"Exported {count} processes to:\n{filepath}")
    
    def _on_export_error(self, error):
        """Called when export fails."""
        self.update_stats()
        messagebox.showerror("Error", f"Failed to export: {error}")
