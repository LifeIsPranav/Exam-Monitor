"""
System Monitor Application
Main application window with modern minimal UI.
"""

import customtkinter as ctk
from ui.theme import COLORS, FONTS, SIZES, ICONS
from ui.components import SidebarButton
from ui.dashboard import DashboardView
from ui.processes_view import ProcessesView
from ui.software_view import SoftwareView
from ui.settings_view import SettingsView
from core.process_monitor import ProcessMonitor
from core.software_monitor import SoftwareMonitor


class SystemMonitorApp(ctk.CTk):
    """Main application window."""
    
    def __init__(self):
        super().__init__()
        
        # Configure window
        self.title("System Monitor")
        self.geometry("1400x800")
        self.minsize(1200, 700)
        
        # Set theme - LIGHT mode
        ctk.set_appearance_mode("light")
        ctk.set_default_color_theme("blue")
        
        # Configure colors - light background
        self.configure(fg_color=COLORS["bg_dark"])
        
        # Initialize monitors
        self.process_monitor = ProcessMonitor()
        self.software_monitor = SoftwareMonitor()
        
        # Views container
        self.views = {}
        self.current_view = None
        self.sidebar_buttons = {}
        
        # Setup UI
        self.setup_ui()
        
        # Show dashboard by default
        self.show_view("dashboard")
    
    def setup_ui(self):
        """Setup the main application UI."""
        # Configure grid
        self.grid_columnconfigure(1, weight=1)
        self.grid_rowconfigure(0, weight=1)
        
        # Create sidebar
        self.create_sidebar()
        
        # Create main content area - light background
        self.content_frame = ctk.CTkFrame(self, fg_color=COLORS["bg_dark"], corner_radius=0)
        self.content_frame.grid(row=0, column=1, sticky="nsew")
        self.content_frame.grid_columnconfigure(0, weight=1)
        self.content_frame.grid_rowconfigure(0, weight=1)
    
    def create_sidebar(self):
        """Create the sidebar navigation with dark contrast."""
        sidebar = ctk.CTkFrame(
            self,
            fg_color=COLORS["sidebar_bg"],
            width=SIZES["sidebar_width"],
            corner_radius=0
        )
        sidebar.grid(row=0, column=0, sticky="nsew")
        sidebar.grid_propagate(False)
        
        # Logo/Title
        logo_frame = ctk.CTkFrame(sidebar, fg_color="transparent")
        logo_frame.pack(fill="x", padx=20, pady=(30, 20))
        
        logo_label = ctk.CTkLabel(
            logo_frame,
            text="System Monitor",
            font=("Segoe UI", 20, "bold"),
            text_color=COLORS["sidebar_text"]
        )
        logo_label.pack(anchor="w")
        
        logo_sublabel = ctk.CTkLabel(
            logo_frame,
            text="Performance & Security",
            font=("Segoe UI", 11),
            text_color=COLORS["text_muted"]
        )
        logo_sublabel.pack(anchor="w", pady=(2, 0))
        
        # Divider
        divider = ctk.CTkFrame(sidebar, fg_color=COLORS["sidebar_hover"], height=1)
        divider.pack(fill="x", padx=20, pady=15)
        
        # Navigation label
        nav_label = ctk.CTkLabel(
            sidebar,
            text="MENU",
            font=("Segoe UI", 10),
            text_color=COLORS["text_muted"]
        )
        nav_label.pack(anchor="w", padx=24, pady=(5, 10))
        
        # Navigation buttons with modern icons
        nav_items = [
            ("dashboard", ICONS["dashboard"], "Dashboard"),
            ("processes", ICONS["processes"], "Processes"),
            ("software", ICONS["software"], "Software"),
            ("settings", ICONS["settings"], "Settings"),
        ]
        
        for view_name, icon, text in nav_items:
            btn = SidebarButton(
                sidebar,
                text=text,
                icon=icon,
                command=lambda v=view_name: self.show_view(v)
            )
            btn.pack(fill="x", padx=12, pady=3)
            self.sidebar_buttons[view_name] = btn
        
        # Spacer
        spacer = ctk.CTkFrame(sidebar, fg_color="transparent")
        spacer.pack(fill="both", expand=True)
        
        # Footer info
        footer_frame = ctk.CTkFrame(sidebar, fg_color="transparent")
        footer_frame.pack(fill="x", padx=20, pady=20)
        
        version_label = ctk.CTkLabel(
            footer_frame,
            text="Version 1.0.0",
            font=("Segoe UI", 10),
            text_color=COLORS["text_muted"]
        )
        version_label.pack(anchor="w")
    
    def show_view(self, view_name):
        """Switch to a different view."""
        # Update sidebar button states
        for name, btn in self.sidebar_buttons.items():
            btn.set_active(name == view_name)
        
        # Hide current view
        if self.current_view:
            self.current_view.grid_forget()
        
        # Track if this is a new view
        is_new_view = view_name not in self.views
        
        # Create or get view
        if is_new_view:
            if view_name == "dashboard":
                self.views[view_name] = DashboardView(self.content_frame, self)
            elif view_name == "processes":
                self.views[view_name] = ProcessesView(self.content_frame, self)
            elif view_name == "software":
                self.views[view_name] = SoftwareView(self.content_frame, self)
            elif view_name == "settings":
                self.views[view_name] = SettingsView(self.content_frame, self)
        
        # Show view
        self.current_view = self.views[view_name]
        self.current_view.grid(row=0, column=0, sticky="nsew")
        
        # Only auto-refresh for newly created views (except dashboard which auto-loads)
        if is_new_view and view_name not in ["dashboard", "settings"]:
            # Trigger async load after view is displayed
            self.after(50, self.current_view.refresh_data)


def run_app():
    """Run the application."""
    app = SystemMonitorApp()
    app.mainloop()


if __name__ == "__main__":
    run_app()
