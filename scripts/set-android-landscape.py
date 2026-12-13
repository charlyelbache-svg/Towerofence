#!/usr/bin/env python3
"""Configura la actividad principal de Capacitor para abrir en horizontal."""
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

manifest = Path('android/app/src/main/AndroidManifest.xml')
if not manifest.exists():
    raise SystemExit(f'No se encontró el manifiesto Android: {manifest}')

ANDROID_NS = 'http://schemas.android.com/apk/res/android'
ET.register_namespace('android', ANDROID_NS)
name_attr = f'{{{ANDROID_NS}}}name'
orientation_attr = f'{{{ANDROID_NS}}}screenOrientation'

tree = ET.parse(manifest)
root = tree.getroot()
found = False
for activity in root.findall('.//activity'):
    name = activity.get(name_attr, '')
    if name.endswith('MainActivity'):
        activity.set(orientation_attr, 'landscape')
        found = True
        break

if not found:
    raise SystemExit('No se encontró la actividad MainActivity en AndroidManifest.xml')

tree.write(manifest, encoding='utf-8', xml_declaration=True)
print('Orientación horizontal configurada en MainActivity.')
