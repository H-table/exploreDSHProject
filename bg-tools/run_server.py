"""Entry point for the local rembg HTTP server (avoids the rembg.exe launcher)."""
import sys

from rembg.cli import main

if __name__ == "__main__":
    sys.exit(main())
