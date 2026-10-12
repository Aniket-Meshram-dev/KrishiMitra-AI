import sqlite3
import os

for dbpath in ['krishimitra.db', 'server/krishimitra.db']:
    if os.path.exists(dbpath):
        conn = sqlite3.connect(dbpath)
        c = conn.cursor()
        tables = [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
        if 'consultation_tickets' in tables:
            c.execute("UPDATE consultation_tickets SET subject = 'टोमॅटो फळांवर काळे डाग' WHERE id = 2")
            conn.commit()
            print(f"Updated ticket 2 in {dbpath}")
        conn.close()
