"""
Purge Seeded Demo Data Script — KrishiMitra AI
Safely purges development demo users ('9876543210', '9876543211', '9876543212')
and their seeded tickets, scans, and farms from SQLite database.
Ensures backup exists before performing deletions.
"""

import os
import sys
import sqlite3

def purge_demo_data(db_path: str = "krishimitra.db"):
    backup_path = f"{db_path}.bak"
    if not os.path.exists(backup_path):
        print(f"[ERROR] Backup file {backup_path} not found! Aborting purge.")
        sys.exit(1)
        
    print(f"Verified backup at: {backup_path}")
    conn = sqlite3.connect(db_path)
    c = conn.cursor()
    
    # 1. Identify demo user IDs
    demo_phones = ('9876543210', '9876543211', '9876543212')
    demo_users = c.execute("SELECT id, phone, name, role FROM users WHERE phone IN (?, ?, ?)", demo_phones).fetchall()
    demo_user_ids = [u[0] for u in demo_users]
    
    print(f"Found {len(demo_users)} demo users to purge: {demo_users}")
    if not demo_user_ids:
        print("No demo users found in database.")
        conn.close()
        return
        
    placeholders = ",".join("?" for _ in demo_user_ids)
    
    # 2. Count and purge tickets
    c.execute(f"SELECT count(*) FROM consultation_tickets WHERE farmer_id IN ({placeholders})", demo_user_ids)
    tickets_count = c.fetchone()[0]
    c.execute(f"DELETE FROM consultation_tickets WHERE farmer_id IN ({placeholders})", demo_user_ids)
    
    # 3. Count and purge farms
    c.execute(f"SELECT count(*) FROM farms WHERE user_id IN ({placeholders})", demo_user_ids)
    farms_count = c.fetchone()[0]
    c.execute(f"DELETE FROM farms WHERE user_id IN ({placeholders})", demo_user_ids)
    
    # 4. Count and purge disease scans
    c.execute(f"SELECT count(*) FROM disease_scans WHERE user_id IN ({placeholders})", demo_user_ids)
    scans_count = c.fetchone()[0]
    c.execute(f"DELETE FROM disease_scans WHERE user_id IN ({placeholders})", demo_user_ids)
    
    # 5. Count and purge soil records
    c.execute(f"SELECT count(*) FROM soil_health_records WHERE user_id IN ({placeholders})", demo_user_ids)
    soil_count = c.fetchone()[0]
    c.execute(f"DELETE FROM soil_health_records WHERE user_id IN ({placeholders})", demo_user_ids)
    
    # 6. Delete demo users
    c.execute(f"DELETE FROM users WHERE id IN ({placeholders})", demo_user_ids)
    users_count = len(demo_users)
    
    conn.commit()
    conn.close()
    
    # Also sync server/krishimitra.db if present
    server_db = os.path.join("server", db_path)
    if os.path.exists(server_db) and os.path.abspath(server_db) != os.path.abspath(db_path):
        import shutil
        shutil.copy2(db_path, server_db)
        print(f"Synchronized purged state to {server_db}")
        
    print("\n--- PURGE COMPLETE REPORT ---")
    print(f"Users purged: {users_count} (Ramesh Patil 9876543210, Dr. Sunita Deshmukh 9876543211, System Administrator 9876543212)")
    print(f"Consultation tickets purged: {tickets_count}")
    print(f"Farms purged: {farms_count}")
    print(f"Disease scans purged: {scans_count}")
    print(f"Soil records purged: {soil_count}")
    print("------------------------------\n")

if __name__ == "__main__":
    purge_demo_data()
