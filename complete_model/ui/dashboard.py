"""
Dashboard View
Main dashboard showing overview statistics.
"""

import customtkinter as ctk
import threading
from ui.theme import COLORS, FONTS, ICONS
from ui.components import StatCard, ModernCard, ModernButton


class DashboardView(ctk.CTkFrame):
    """Dashboard view showing system overview."""
    
    def __init__(self, parent, app):
        super().__init__(parent, fg_color="transparent")
        self.app = app
        self.is_loading = False
        
        self.setup_ui()
        # Load data asynchronously after UI is ready
        self.after(100, self.refresh_data)
    
    def setup_ui(self):
        """Setup the dashboard UI."""
        # Main container with padding
        container = ctk.CTkFrame(self, fg_color="transparent")
        container.pack(fill="both", expand=True, padx=30, pady=25)
        
        # Header
        header = ctk.CTkLabel(
            container,
            text="Dashboard",
            font=FONTS["heading_large"],
            text_color=COLORS["text_primary"],
            anchor="w"
        )
        header.pack(fill="x", pady=(0, 5))
        
        subtitle = ctk.CTkLabel(
            container,
            text="System overview and quick statistics",
            font=FONTS["body"],
            text_color=COLORS["text_muted"],
            anchor="w"
        )
        subtitle.pack(fill="x", pady=(0, 25))
        
        # Stats cards container
        stats_frame = ctk.CTkFrame(container, fg_color="transparent")
        stats_frame.pack(fill="x", pady=10)
        
        # Configure grid
        stats_frame.grid_columnconfigure((0, 1, 2, 3), weight=1)
        
        # Stat cards with refined icons
        self.total_processes_card = StatCard(
            stats_frame,
            title="Total Processes",
            value="...",
            icon=ICONS["processes"],
            color=COLORS["accent_primary"]
        )
        self.total_processes_card.grid(row=0, column=0, padx=8, pady=10, sticky="nsew")
        
        self.flagged_processes_card = StatCard(
            stats_frame,
            title="Flagged Processes",
            value="...",
            icon=ICONS["warning"],
            color=COLORS["accent_danger"]
        )
        self.flagged_processes_card.grid(row=0, column=1, padx=8, pady=10, sticky="nsew")
        
        self.total_software_card = StatCard(
            stats_frame,
            title="Installed Software",
            value="...",
            icon=ICONS["software"],
            color=COLORS["accent_success"]
        )
        self.total_software_card.grid(row=0, column=2, padx=8, pady=10, sticky="nsew")
        
        self.flagged_software_card = StatCard(
            stats_frame,
            title="Flagged Software",
            value="...",
            icon=ICONS["warning"],
            color=COLORS["accent_warning"]
        )
        self.flagged_software_card.grid(row=0, column=3, padx=8, pady=10, sticky="nsew")
        
        # Quick actions card
        actions_card = ModernCard(container, title="Quick Actions")
        actions_card.pack(fill="x", pady=20)
        
        actions_inner = ctk.CTkFrame(actions_card, fg_color="transparent")
        actions_inner.pack(fill="x", padx=20, pady=(0, 20))
        
        self.refresh_btn = ModernButton(
            actions_inner,
            text="Refresh All",
            icon=ICONS["refresh"],
            command=self.refresh_data,
            variant="primary"
        )
        self.refresh_btn.pack(side="left", padx=(0, 10))
        
        view_processes_btn = ModernButton(
            actions_inner,
            text="View Processes",
            icon=ICONS["arrow_right"],
            command=lambda: self.app.show_view("processes"),
            variant="outline"
        )
        view_processes_btn.pack(side="left", padx=5)
        
        view_software_btn = ModernButton(
            actions_inner,
            text="View Software",
            icon=ICONS["arrow_right"],
            command=lambda: self.app.show_view("software"),
            variant="outline"
        )
        view_software_btn.pack(side="left", padx=5)
        
        # Status card
        self.status_card = ModernCard(container, title="System Status")
        self.status_card.pack(fill="both", expand=True, pady=(0, 10))
        
        self.status_content = ctk.CTkFrame(self.status_card, fg_color="transparent")
        self.status_content.pack(fill="both", expand=True, padx=20, pady=(0, 20))
        
        self.status_label = ctk.CTkLabel(
            self.status_content,
            text="Loading...",
            font=FONTS["body"],
            text_color=COLORS["text_secondary"],
            anchor="w",
            justify="left"
        )
        self.status_label.pack(fill="both", expand=True)
    
    def refresh_data(self):
        """Refresh all dashboard data in background."""
        if self.is_loading:
            return
        
        self.is_loading = True
        self.refresh_btn.configure(state="disabled")
        self.status_label.configure(text="⏳ Loading data...")
        
        # Run data loading in background thread
        thread = threading.Thread(target=self._load_data_thread, daemon=True)
        thread.start()
    
    def _load_data_thread(self):
        """Background thread to load data."""
        try:
            # Get process counts
            total_proc, flagged_proc = self.app.process_monitor.get_process_count()
            
            # Get software counts
            total_soft, flagged_soft = self.app.software_monitor.get_software_count()
            
            # Update UI in main thread
            self.after(0, lambda: self._on_data_loaded(total_proc, flagged_proc, total_soft, flagged_soft))
        except Exception as e:
            self.after(0, lambda: self._on_load_error(str(e)))
    
    def _on_data_loaded(self, total_proc, flagged_proc, total_soft, flagged_soft):
        """Called when data loading is complete."""
        self.is_loading = False
        self.refresh_btn.configure(state="normal")
        
        # Update cards
        self.total_processes_card.update_value(total_proc)
        self.flagged_processes_card.update_value(flagged_proc)
        self.total_software_card.update_value(total_soft)
        self.flagged_software_card.update_value(flagged_soft)
        
        # Update status
        status_text = self._generate_status_text(total_proc, flagged_proc, total_soft, flagged_soft)
        self.status_label.configure(text=status_text)
    
    def _on_load_error(self, error):
        """Called when data loading fails."""
        self.is_loading = False
        self.refresh_btn.configure(state="normal")
        self.status_label.configure(text=f"Error loading data: {error}")
    
    def _generate_status_text(self, total_proc, flagged_proc, total_soft, flagged_soft):
        """Generate status summary text."""
        lines = []
        
        if flagged_proc == 0 and flagged_soft == 0:
            lines.append("System is clean - No flagged items detected")
        else:
            if flagged_proc > 0:
                lines.append(f"{ICONS['warning']}  {flagged_proc} flagged process(es) currently running")
            if flagged_soft > 0:
                lines.append(f"{ICONS['warning']}  {flagged_soft} flagged software installed")
        
        lines.append("")
        lines.append(f"{ICONS['processes']}  Monitoring {total_proc} active processes")
        lines.append(f"{ICONS['software']}  {total_soft} software applications installed")
        lines.append("")
        lines.append(f"{ICONS['arrow_right']}  Use the sidebar to navigate between views")
        lines.append(f"{ICONS['export']}  Export data using the buttons in each view")
        
        return "\n".join(lines)
