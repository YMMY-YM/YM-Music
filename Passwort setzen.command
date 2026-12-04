#!/bin/bash
cd "$(dirname "$0")" && python3 passwort_setzen.py
read -n 1 -s -r -p "Fertig. Taste druecken zum Schliessen."
