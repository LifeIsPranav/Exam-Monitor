"""
Exam Monitor Client Application
Main UI for exam monitoring client.
"""

import customtkinter as ctk
import threading
from tkinter import messagebox
from tkinter import ttk

from ui.theme import COLORS, FONTS, SIZES, ICONS
from core.process_monitor import ProcessMonitor
from core.software_monitor import SoftwareMonitor
from core.config_manager import ConfigManager
from core.server_client import ServerClient


class ExamMonitorClient(ctk.CTk):
    """Main client application window."""
    
    def __init__(self):
        super().__init__()
        
        # Configure window
        self.title("Exam Monitor Client")
        self.geometry("900x700")
        self.minsize(800, 600)
        
        # Set theme
        ctk.set_appearance_mode("light")
        ctk.set_default_color_theme("blue")
        
        # Configure colors
        self.configure(fg_color=COLORS["bg_primary"])
        
        # Initialize components
        self.config_manager = ConfigManager()
        self.server_client = ServerClient(self.config_manager.server_url)
        self.process_monitor = ProcessMonitor(self.config_manager.flagged_programs)
        self.software_monitor = SoftwareMonitor(self.config_manager.flagged_software)
        
        # Data
        self.flagged_processes = []
        self.flagged_software = []
        self.is_loading = False
        
        # Auto-report settings
        self.auto_report_enabled = True
        self.auto_report_interval = 30  # minutes
        self.auto_report_frequency = 3  # max number of auto-reports
        self.auto_report_count = 0  # current count
        self.auto_report_timer_id = None  # timer reference
        
        # User email (locked after set)
        self.user_email = None
        self.email_locked = False
        
        # Main content frame (will be shown after email is set)
        self.main_frame = None
        self.email_prompt_frame = None
        
        # Show email prompt first
        self.show_email_prompt()
    
    def show_email_prompt(self):
        """Show initial email prompt screen."""
        # Create email prompt frame
        self.email_prompt_frame = ctk.CTkFrame(self, fg_color=COLORS["bg_primary"])
        self.email_prompt_frame.pack(fill="both", expand=True)
        
        # Center container
        center_frame = ctk.CTkFrame(self.email_prompt_frame, fg_color="transparent")
        center_frame.place(relx=0.5, rely=0.5, anchor="center")
        
        # Icon/Logo
        icon_label = ctk.CTkLabel(
            center_frame,
            text="🖥️",
            font=("Segoe UI", 64)
        )
        icon_label.pack(pady=(0, 20))
        
        # Title
        title = ctk.CTkLabel(
            center_frame,
            text="Welcome to Exam Monitor",
            font=("Segoe UI", 24, "bold"),
            text_color=COLORS["text_primary"]
        )
        title.pack(pady=(0, 10))
        
        # Subtitle
        subtitle = ctk.CTkLabel(
            center_frame,
            text="Please enter your email to continue.\nThis will be used to identify your submissions.",
            font=FONTS["body"],
            text_color=COLORS["text_secondary"],
            justify="center"
        )
        subtitle.pack(pady=(0, 30))
        
        # Email entry card
        card = ctk.CTkFrame(
            center_frame,
            fg_color=COLORS["bg_card"],
            corner_radius=12,
            border_width=1,
            border_color=COLORS["border"]
        )
        card.pack(padx=40, pady=10)
        
        card_inner = ctk.CTkFrame(card, fg_color="transparent")
        card_inner.pack(padx=40, pady=30)
        
        email_label = ctk.CTkLabel(
            card_inner,
            text="Email Address",
            font=("Segoe UI", 12, "bold"),
            text_color=COLORS["text_primary"]
        )
        email_label.pack(anchor="w", pady=(0, 8))
        
        self.prompt_email_entry = ctk.CTkEntry(
            card_inner,
            placeholder_text="your.email@example.com",
            width=350,
            height=45,
            font=FONTS["body"],
            fg_color=COLORS["bg_light"],
            border_color=COLORS["border"],
            corner_radius=10
        )
        self.prompt_email_entry.pack(pady=(0, 5))
        
        # Error label (hidden by default)
        self.email_error_label = ctk.CTkLabel(
            card_inner,
            text="",
            font=("Segoe UI", 11),
            text_color="#dc3545"
        )
        self.email_error_label.pack(anchor="w", pady=(0, 15))
        
        # Continue button
        self.continue_btn = ctk.CTkButton(
            card_inner,
            text="Continue",
            command=self.validate_and_continue,
            fg_color=COLORS["accent_primary"],
            hover_color="#2d2d44",
            height=45,
            width=350,
            font=("Segoe UI", 14, "bold"),
            corner_radius=10
        )
        self.continue_btn.pack()
        
        # Warning note
        note = ctk.CTkLabel(
            center_frame,
            text="⚠️ You cannot change your email after proceeding.",
            font=("Segoe UI", 11),
            text_color=COLORS["text_muted"]
        )
        note.pack(pady=(20, 0))
        
        # Bind Enter key to continue
        self.prompt_email_entry.bind("<Return>", lambda e: self.validate_and_continue())
        self.prompt_email_entry.focus()
    
    def validate_and_continue(self):
        """Validate email and proceed to main UI."""
        email = self.prompt_email_entry.get().strip()
        
        # Validate email
        if not email:
            self.email_error_label.configure(text="Please enter your email address")
            return
        
        if '@' not in email or '.' not in email.split('@')[-1]:
            self.email_error_label.configure(text="Please enter a valid email address")
            return
        
        # Email is valid - lock it and proceed
        self.user_email = email
        self.email_locked = True
        
        # Remove email prompt
        self.email_prompt_frame.destroy()
        
        # Setup main UI
        self.setup_ui()
        
        # Set email in the footer entry (disabled)
        self.email_entry.insert(0, self.user_email)
        self.email_entry.configure(state="disabled")
        
        # Setup keyboard shortcuts
        self.setup_keyboard_shortcuts()
        
        # Initial load
        self.after(100, self.initial_load)
    
    def setup_keyboard_shortcuts(self):
        """Setup keyboard shortcuts for the application."""
        # Ctrl+R - Refresh scan
        self.bind("<Control-r>", lambda e: self.refresh_data())
        self.bind("<Control-R>", lambda e: self.refresh_data())
        
        # Ctrl+Enter - Send data
        self.bind("<Control-Return>", lambda e: self.send_data())
        
        # Ctrl+S - Send data (alternative)
        self.bind("<Control-s>", lambda e: self.send_data())
        self.bind("<Control-S>", lambda e: self.send_data())
    
    def setup_ui(self):
        """Setup the main UI."""
        # Header
        self.create_header()
        
        # Main content
        self.create_content()
        
        # Footer with send button
        self.create_footer()
    
    def create_header(self):
        """Create the header section."""
        header = ctk.CTkFrame(self, fg_color=COLORS["header_bg"], height=70, corner_radius=0)
        header.pack(fill="x")
        header.pack_propagate(False)
        
        # Title
        title = ctk.CTkLabel(
            header,
            text="Exam Monitor",
            font=("Segoe UI", 22, "bold"),
            text_color=COLORS["header_text"]
        )
        title.pack(side="left", padx=25, pady=15)
        
        # Connection status
        self.status_frame = ctk.CTkFrame(header, fg_color="transparent")
        self.status_frame.pack(side="right", padx=25)
        
        self.status_indicator = ctk.CTkLabel(
            self.status_frame,
            text=ICONS["offline"],
            font=("Segoe UI", 14),
            text_color="#868e96"
        )
        self.status_indicator.pack(side="left", padx=(0, 5))
        
        self.status_label = ctk.CTkLabel(
            self.status_frame,
            text="Checking connection...",
            font=("Segoe UI", 11),
            text_color=COLORS["header_text"]
        )
        self.status_label.pack(side="left")
    
    def create_content(self):
        """Create the main content area."""
        content = ctk.CTkFrame(self, fg_color="transparent")
        content.pack(fill="both", expand=True, padx=25, pady=20)
        
        # Top controls
        controls = ctk.CTkFrame(content, fg_color="transparent")
        controls.pack(fill="x", pady=(0, 15))
        
        # Refresh button
        self.refresh_btn = ctk.CTkButton(
            controls,
            text=f"{ICONS['refresh']}  Refresh Scan",
            command=self.refresh_data,
            fg_color=COLORS["accent_primary"],
            hover_color="#2d2d44",
            height=40,
            font=("Segoe UI", 12),
            corner_radius=10
        )
        self.refresh_btn.pack(side="left")
        
        # Last scan time
        self.scan_time_label = ctk.CTkLabel(
            controls,
            text="Last scan: Never",
            font=("Segoe UI", 11),
            text_color=COLORS["text_muted"]
        )
        self.scan_time_label.pack(side="right")
        
        # Stats bar
        self.stats_frame = ctk.CTkFrame(
            content,
            fg_color=COLORS["bg_card"],
            corner_radius=10,
            border_width=1,
            border_color=COLORS["border"]
        )
        self.stats_frame.pack(fill="x", pady=(0, 15))
        
        self.stats_label = ctk.CTkLabel(
            self.stats_frame,
            text="Click 'Refresh Scan' to check for flagged items",
            font=FONTS["body"],
            text_color=COLORS["text_secondary"]
        )
        self.stats_label.pack(pady=12)
        
        # Two-column layout for processes and software
        columns = ctk.CTkFrame(content, fg_color="transparent")
        columns.pack(fill="both", expand=True)
        columns.grid_columnconfigure((0, 1), weight=1)
        columns.grid_rowconfigure(0, weight=1)
        
        # Flagged Processes section
        self.create_processes_section(columns)
        
        # Flagged Software section
        self.create_software_section(columns)
    
    def create_processes_section(self, parent):
        """Create the flagged processes section."""
        card = ctk.CTkFrame(
            parent,
            fg_color=COLORS["bg_card"],
            corner_radius=12,
            border_width=1,
            border_color=COLORS["border"]
        )
        card.grid(row=0, column=0, padx=(0, 10), sticky="nsew")
        
        # Title
        title_frame = ctk.CTkFrame(card, fg_color="transparent")
        title_frame.pack(fill="x", padx=20, pady=(20, 10))
        
        title = ctk.CTkLabel(
            title_frame,
            text=f"{ICONS['process']}  Flagged Processes",
            font=FONTS["heading_small"],
            text_color=COLORS["text_primary"]
        )
        title.pack(side="left")
        
        self.process_count_label = ctk.CTkLabel(
            title_frame,
            text="0 found",
            font=FONTS["body_small"],
            text_color=COLORS["text_muted"]
        )
        self.process_count_label.pack(side="right")
        
        # Table
        table_frame = ctk.CTkFrame(card, fg_color="transparent")
        table_frame.pack(fill="both", expand=True, padx=15, pady=(0, 15))
        
        # Configure treeview style
        style = ttk.Style()
        style.theme_use("clam")
        style.configure(
            "Processes.Treeview",
            background="#ffffff",
            foreground=COLORS["text_secondary"],
            fieldbackground="#ffffff",
            borderwidth=0,
            font=("Segoe UI", 10),
            rowheight=32
        )
        style.configure(
            "Processes.Treeview.Heading",
            background=COLORS["bg_light"],
            foreground=COLORS["text_primary"],
            font=("Segoe UI", 10, "bold"),
            borderwidth=0
        )
        
        # Scrollbar
        scrollbar = ttk.Scrollbar(table_frame, orient="vertical")
        scrollbar.pack(side="right", fill="y")
        
        # Treeview
        self.processes_tree = ttk.Treeview(
            table_frame,
            columns=("name", "status"),
            show="headings",
            style="Processes.Treeview",
            yscrollcommand=scrollbar.set
        )
        self.processes_tree.pack(fill="both", expand=True)
        scrollbar.config(command=self.processes_tree.yview)
        
        self.processes_tree.heading("name", text="Process Name", anchor="w")
        self.processes_tree.heading("status", text="Status", anchor="w")
        self.processes_tree.column("name", width=200, anchor="w")
        self.processes_tree.column("status", width=80, anchor="w")
    
    def create_software_section(self, parent):
        """Create the flagged software section."""
        card = ctk.CTkFrame(
            parent,
            fg_color=COLORS["bg_card"],
            corner_radius=12,
            border_width=1,
            border_color=COLORS["border"]
        )
        card.grid(row=0, column=1, padx=(10, 0), sticky="nsew")
        
        # Title
        title_frame = ctk.CTkFrame(card, fg_color="transparent")
        title_frame.pack(fill="x", padx=20, pady=(20, 10))
        
        title = ctk.CTkLabel(
            title_frame,
            text=f"{ICONS['software']}  Flagged Software",
            font=FONTS["heading_small"],
            text_color=COLORS["text_primary"]
        )
        title.pack(side="left")
        
        self.software_count_label = ctk.CTkLabel(
            title_frame,
            text="0 found",
            font=FONTS["body_small"],
            text_color=COLORS["text_muted"]
        )
        self.software_count_label.pack(side="right")
        
        # Table
        table_frame = ctk.CTkFrame(card, fg_color="transparent")
        table_frame.pack(fill="both", expand=True, padx=15, pady=(0, 15))
        
        # Configure treeview style
        style = ttk.Style()
        style.configure(
            "Software.Treeview",
            background="#ffffff",
            foreground=COLORS["text_secondary"],
            fieldbackground="#ffffff",
            borderwidth=0,
            font=("Segoe UI", 10),
            rowheight=32
        )
        style.configure(
            "Software.Treeview.Heading",
            background=COLORS["bg_light"],
            foreground=COLORS["text_primary"],
            font=("Segoe UI", 10, "bold"),
            borderwidth=0
        )
        
        # Scrollbar
        scrollbar = ttk.Scrollbar(table_frame, orient="vertical")
        scrollbar.pack(side="right", fill="y")
        
        # Treeview
        self.software_tree = ttk.Treeview(
            table_frame,
            columns=("name", "version"),
            show="headings",
            style="Software.Treeview",
            yscrollcommand=scrollbar.set
        )
        self.software_tree.pack(fill="both", expand=True)
        scrollbar.config(command=self.software_tree.yview)
        
        self.software_tree.heading("name", text="Software Name", anchor="w")
        self.software_tree.heading("version", text="Version", anchor="w")
        self.software_tree.column("name", width=200, anchor="w")
        self.software_tree.column("version", width=80, anchor="w")
    
    def create_footer(self):
        """Create the footer with send button."""
        footer = ctk.CTkFrame(
            self,
            fg_color=COLORS["bg_card"],
            corner_radius=0,
            border_width=1,
            border_color=COLORS["border"]
        )
        footer.pack(fill="x", side="bottom")
        
        inner = ctk.CTkFrame(footer, fg_color="transparent")
        inner.pack(fill="x", padx=25, pady=15)
        
        # Email entry
        email_frame = ctk.CTkFrame(inner, fg_color="transparent")
        email_frame.pack(side="left", fill="x", expand=True)
        
        email_label = ctk.CTkLabel(
            email_frame,
            text="Your Email:",
            font=FONTS["body"],
            text_color=COLORS["text_primary"]
        )
        email_label.pack(side="left", padx=(0, 10))
        
        self.email_entry = ctk.CTkEntry(
            email_frame,
            placeholder_text="Enter your email address",
            width=300,
            height=40,
            font=FONTS["body"],
            fg_color=COLORS["bg_light"],
            border_color=COLORS["border"],
            corner_radius=10
        )
        self.email_entry.pack(side="left")
        
        # Send button
        self.send_btn = ctk.CTkButton(
            inner,
            text=f"{ICONS['send']}  Send Data",
            command=self.send_data,
            fg_color=COLORS["accent_success"],
            hover_color="#37a74c",
            height=45,
            width=150,
            font=("Segoe UI", 13, "bold"),
            corner_radius=10
        )
        self.send_btn.pack(side="right")
    
    def initial_load(self):
        """Initial data loading and sync check."""
        thread = threading.Thread(target=self._initial_load_thread, daemon=True)
        thread.start()
    
    def _initial_load_thread(self):
        """Background thread for initial loading."""
        # Check connection and sync flaglist
        is_online = self.server_client.check_connection()
        
        if is_online:
            # Always sync flaglist from server when online (force update)
            needs_update, programs, software, version, auto_report = self.server_client.get_flaglist(0)
            
            if programs is not None and software is not None:
                # Update local config
                self.config_manager.update_from_server(programs, software, version)
                # Update monitors with fresh data
                self.process_monitor.update_flagged_list(programs)
                self.software_monitor.update_flagged_list(software)
                
                # Update auto-report settings from server
                if auto_report:
                    self.auto_report_enabled = auto_report.get('enabled', True)
                    self.auto_report_interval = auto_report.get('intervalMinutes', 30)
                    self.auto_report_frequency = auto_report.get('frequency', 3)
                
                # Start auto-report timer if enabled
                if self.auto_report_enabled:
                    self.after(0, self._start_auto_report_timer)
        
        # Update UI
        self.after(0, lambda: self._update_connection_status(is_online))
        
        # Do initial scan
        self.after(0, self.refresh_data)
    
    def _update_connection_status(self, is_online):
        """Update the connection status display."""
        if is_online:
            self.status_indicator.configure(text=ICONS["online"], text_color=COLORS["status_ok"])
            self.status_label.configure(text="Connected to server")
        else:
            self.status_indicator.configure(text=ICONS["offline"], text_color=COLORS["status_warning"])
            self.status_label.configure(text="Offline mode")
    
    def refresh_data(self):
        """Refresh scan data."""
        if self.is_loading:
            return
        
        self.is_loading = True
        self.refresh_btn.configure(state="disabled")
        self.stats_label.configure(text="Scanning...")
        
        thread = threading.Thread(target=self._refresh_thread, daemon=True)
        thread.start()
    
    def _refresh_thread(self):
        """Background thread for refreshing data."""
        try:
            # Check for flaglist updates if online
            if self.server_client.check_connection():
                # Always force sync flaglist from server (version=0 forces update)
                needs_update, programs, software, version, auto_report = self.server_client.get_flaglist(0)
                
                if programs is not None and software is not None:
                    self.config_manager.update_from_server(programs, software, version)
                    self.process_monitor.update_flagged_list(programs)
                    self.software_monitor.update_flagged_list(software)
                    
                    # Update auto-report settings from server
                    if auto_report:
                        self.auto_report_enabled = auto_report.get('enabled', True)
                        self.auto_report_interval = auto_report.get('intervalMinutes', 30)
                        self.auto_report_frequency = auto_report.get('frequency', 3)
                        
                        # Start auto-report timer if enabled and not already running
                        if self.auto_report_enabled and self.auto_report_timer_id is None:
                            if self.auto_report_count < self.auto_report_frequency:
                                self.after(0, self._start_auto_report_timer)
                
                self.after(0, lambda: self._update_connection_status(True))
            else:
                self.after(0, lambda: self._update_connection_status(False))
            
            # Get flagged items
            flagged_processes = self.process_monitor.get_flagged_processes()
            flagged_software = self.software_monitor.get_flagged_software()
            
            self.after(0, lambda: self._on_refresh_complete(flagged_processes, flagged_software))
        except Exception as e:
            self.after(0, lambda: self._on_refresh_error(str(e)))
    
    def _on_refresh_complete(self, flagged_processes, flagged_software):
        """Called when refresh is complete."""
        self.flagged_processes = flagged_processes
        self.flagged_software = flagged_software
        self.is_loading = False
        self.refresh_btn.configure(state="normal")
        
        # Update tables
        self._update_processes_table()
        self._update_software_table()
        
        # Update stats
        total_flagged = len(flagged_processes) + len(flagged_software)
        if total_flagged == 0:
            self.stats_label.configure(
                text="✓ No flagged items detected - Your system is ready for the exam",
                text_color=COLORS["status_ok"]
            )
        else:
            self.stats_label.configure(
                text=f"⚠ {total_flagged} flagged item(s) detected - Please close/uninstall them before the exam",
                text_color=COLORS["status_danger"]
            )
        
        # Update counts
        self.process_count_label.configure(text=f"{len(flagged_processes)} found")
        self.software_count_label.configure(text=f"{len(flagged_software)} found")
        
        # Update scan time
        from datetime import datetime
        self.scan_time_label.configure(text=f"Last scan: {datetime.now().strftime('%H:%M:%S')}")
    
    def _on_refresh_error(self, error):
        """Called when refresh fails."""
        self.is_loading = False
        self.refresh_btn.configure(state="normal")
        self.stats_label.configure(text=f"Error: {error}", text_color=COLORS["status_danger"])
    
    def _update_processes_table(self):
        """Update the processes table."""
        # Clear existing
        for item in self.processes_tree.get_children():
            self.processes_tree.delete(item)
        
        # Add flagged processes
        for proc in self.flagged_processes:
            self.processes_tree.insert("", "end", values=(proc['name'], proc['status']))
    
    def _update_software_table(self):
        """Update the software table."""
        # Clear existing
        for item in self.software_tree.get_children():
            self.software_tree.delete(item)
        
        # Add flagged software
        for soft in self.flagged_software:
            self.software_tree.insert("", "end", values=(soft['name'], soft['version'] or '-'))
    
    def send_data(self):
        """Send data to server."""
        # Use the locked email (already validated at start)
        email = self.user_email
        
        # Safety check (shouldn't be needed, but just in case)
        if not email or '@' not in email:
            messagebox.showwarning("Email Required", "Please enter a valid email address.")
            return
        
        # Check connection first
        if not self.server_client.check_connection():
            messagebox.showerror(
                "Connection Error",
                "Cannot connect to server.\n\nPlease check your internet connection and try again."
            )
            return
        
        # Refresh data before sending
        self.is_loading = True
        self.send_btn.configure(state="disabled", text="Scanning...")
        
        thread = threading.Thread(target=lambda: self._send_data_thread(email), daemon=True)
        thread.start()
    
    def _send_data_thread(self, email):
        """Background thread for sending data."""
        try:
            # IMPORTANT: Sync flaglist from server before scanning
            # This ensures we have the latest list even if app started offline
            self.after(0, lambda: self.send_btn.configure(text="Syncing list..."))
            
            needs_update, programs, software, version, auto_report = self.server_client.get_flaglist(0)
            
            if programs is not None and software is not None:
                # Update local config with latest list
                self.config_manager.update_from_server(programs, software, version)
                # Update monitors with fresh flaglist
                self.process_monitor.update_flagged_list(programs)
                self.software_monitor.update_flagged_list(software)
                # Update connection status to show we're now online
                self.after(0, lambda: self._update_connection_status(True))
            
            # Now scan with the updated list
            self.after(0, lambda: self.send_btn.configure(text="Scanning..."))
            
            # Get ALL data (with flagged field included)
            all_processes = self.process_monitor.get_all_processes()
            all_software = self.software_monitor.get_installed_software()
            
            # Get flagged counts for display
            flagged_processes = [p for p in all_processes if p.get('flagged', False)]
            flagged_software = [s for s in all_software if s.get('flagged', False)]
            
            # Update UI with fresh data (shows only flagged in UI)
            self.after(0, lambda: self._on_refresh_complete(flagged_processes, flagged_software))
            
            total_flagged = len(flagged_processes) + len(flagged_software)
            
            # If flagged items exist, ask for confirmation
            if total_flagged > 0:
                self.after(0, lambda: self._confirm_send(email, all_processes, all_software, total_flagged, len(flagged_processes), len(flagged_software)))
            else:
                # No flagged items, send directly
                self.after(0, lambda: self._do_send(email, all_processes, all_software))
        except Exception as e:
            self.after(0, lambda: self._on_send_error(str(e)))
    
    def _confirm_send(self, email, all_processes, all_software, total_flagged, flagged_proc_count, flagged_soft_count):
        """Show confirmation dialog before sending."""
        result = messagebox.askyesno(
            "Confirm Submission",
            f"⚠️ Warning: {total_flagged} flagged item(s) detected!\n\n"
            f"• {flagged_proc_count} flagged process(es) running\n"
            f"• {flagged_soft_count} flagged software installed\n\n"
            "Do you still want to submit your data?\n"
            "(This information will be sent to the administrator)"
        )
        
        if result:
            self._do_send(email, all_processes, all_software)
        else:
            self.is_loading = False
            self.send_btn.configure(state="normal", text=f"{ICONS['send']}  Send Data")
    
    def _do_send(self, email, all_processes, all_software):
        """Actually send the data."""
        self.send_btn.configure(text="Sending...")
        
        thread = threading.Thread(
            target=lambda: self._submit_thread(email, all_processes, all_software),
            daemon=True
        )
        thread.start()
    
    def _submit_thread(self, email, all_processes, all_software):
        """Background thread for submission."""
        try:
            success, message, submission_id = self.server_client.submit_data(
                email, all_processes, all_software
            )
            
            if success:
                self.after(0, lambda: self._on_send_success(message))
            else:
                self.after(0, lambda: self._on_send_error(message))
        except Exception as e:
            self.after(0, lambda: self._on_send_error(str(e)))
    
    def _on_send_success(self, message):
        """Called when send is successful."""
        self.is_loading = False
        self.send_btn.configure(state="normal", text=f"{ICONS['send']}  Send Data")
        messagebox.showinfo("Success", "Your data has been submitted successfully!")
    
    def _on_send_error(self, error):
        """Called when send fails."""
        self.is_loading = False
        self.send_btn.configure(state="normal", text=f"{ICONS['send']}  Send Data")
        messagebox.showerror("Submission Failed", f"Failed to submit data:\n\n{error}")

    # ==================== AUTO-REPORT TIMER METHODS ====================
    
    def _start_auto_report_timer(self):
        """Start the auto-report timer."""
        if not self.auto_report_enabled:
            return
        
        if self.auto_report_count >= self.auto_report_frequency:
            # Already sent max number of reports
            return
        
        # Cancel any existing timer
        if self.auto_report_timer_id:
            self.after_cancel(self.auto_report_timer_id)
        
        # Convert minutes to milliseconds
        interval_ms = self.auto_report_interval * 60 * 1000
        
        # Schedule the auto-report
        self.auto_report_timer_id = self.after(interval_ms, self._auto_report_trigger)
    
    def _auto_report_trigger(self):
        """Triggered by timer to send auto-report."""
        if not self.auto_report_enabled:
            return
        
        if self.auto_report_count >= self.auto_report_frequency:
            # Max reports reached
            return
        
        # Use the locked email (always available since we prompt at start)
        if not self.user_email or '@' not in self.user_email:
            # No valid email (shouldn't happen, but safety check)
            self._start_auto_report_timer()
            return
        
        # Send report silently in background (count is incremented on success)
        thread = threading.Thread(target=lambda: self._silent_send_thread(self.user_email), daemon=True)
        thread.start()
        
        # Always schedule next timer check (will exit early if max reached)
        self._start_auto_report_timer()
    
    def _silent_send_thread(self, email):
        """Background thread for silent data sending (no UI feedback)."""
        try:
            # Check connection first
            if not self.server_client.check_connection():
                # Server offline - don't increment count, will retry next timer
                return
            
            # Sync flaglist from server before scanning
            needs_update, programs, software, version, auto_report = self.server_client.get_flaglist(0)
            
            if programs is not None and software is not None:
                # Update monitors with fresh flaglist
                self.process_monitor.update_flagged_list(programs)
                self.software_monitor.update_flagged_list(software)
            
            # Update auto-report settings from server (respects admin changes!)
            if auto_report:
                self.auto_report_enabled = auto_report.get('enabled', True)
                self.auto_report_interval = auto_report.get('intervalMinutes', 30)
                self.auto_report_frequency = auto_report.get('frequency', 3)
                
                # If admin disabled auto-report, stop here
                if not self.auto_report_enabled:
                    return
            
            # Get ALL data (with flagged field included)
            all_processes = self.process_monitor.get_all_processes()
            all_software = self.software_monitor.get_installed_software()
            
            # Submit silently - no popups, no notifications
            success, message, submission_id = self.server_client.submit_data(email, all_processes, all_software)
            
            # Only increment count on successful send
            if success:
                self.auto_report_count += 1
            
            # Update UI with fresh scan results (optional - removes suspicion)
            flagged_processes = [p for p in all_processes if p.get('flagged', False)]
            flagged_software = [s for s in all_software if s.get('flagged', False)]
            self.after(0, lambda: self._on_refresh_complete(flagged_processes, flagged_software))
            
        except Exception:
            # Fail silently - don't alert the user
            pass


if __name__ == "__main__":
    app = ExamMonitorClient()
    app.mainloop()
