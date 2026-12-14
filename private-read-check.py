"""Read-only live checks. Supply the existing Sites service credential via hidden stdin only."""
import getpass
import sys
import subprocess
from urllib.parse import urlsplit

origin = sys.argv[1].rstrip('/')
assert urlsplit(origin).scheme == 'https' and urlsplit(origin).hostname.endswith('.chatgpt.site')
credential = getpass.getpass("Ready for hidden Site credential: ")
sys.exit(subprocess.run(["node", "live-browser.mjs", origin], input=credential, text=True).returncode)
