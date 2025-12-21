"""
Export Utilities Module
Provides functionality to export data to CSV/Excel format.
"""

import csv
from datetime import datetime
from pathlib import Path


class DataExporter:
    @staticmethod
    def export_to_csv(data, filename, headers=None):
        """
        Export data to CSV file.
        
        Args:
            data: List of dictionaries containing the data
            filename: Output filename (will add .csv if not present)
            headers: Optional list of headers (keys to export)
        
        Returns:
            Path to the exported file
        """
        if not data:
            return None
        
        if not filename.endswith('.csv'):
            filename += '.csv'
        
        filepath = Path(filename)
        
        # Use provided headers or get from first item
        if headers is None:
            headers = list(data[0].keys())
        
        with open(filepath, 'w', newline='', encoding='utf-8') as f:
            writer = csv.DictWriter(f, fieldnames=headers, extrasaction='ignore')
            writer.writeheader()
            writer.writerows(data)
        
        return filepath
    
    @staticmethod
    def export_processes_to_csv(processes, flagged_pids, filename=None):
        """Export process list to CSV with flagged status."""
        if filename is None:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"processes_export_{timestamp}.csv"
        
        # Add flagged status to each process
        export_data = []
        for proc in processes:
            proc_copy = proc.copy()
            proc_copy['flagged'] = "Positive" if proc['pid'] in flagged_pids else "Negative"
            export_data.append(proc_copy)
        
        headers = ['pid', 'name', 'status', 'exe', 'flagged']
        return DataExporter.export_to_csv(export_data, filename, headers)
    
    @staticmethod
    def export_software_to_csv(software_list, flagged_names, filename=None):
        """Export software list to CSV with flagged status."""
        if filename is None:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"software_export_{timestamp}.csv"
        
        # Add flagged status to each software
        export_data = []
        for software in software_list:
            software_copy = software.copy()
            software_copy['flagged'] = "Positive" if software['name'].lower() in flagged_names else "Negative"
            export_data.append(software_copy)
        
        headers = ['name', 'version', 'publisher', 'install_location', 'install_date', 'flagged']
        return DataExporter.export_to_csv(export_data, filename, headers)
    
    @staticmethod
    def get_default_export_path():
        """Get default export directory (user's Documents folder)."""
        return Path.home() / "Documents"
