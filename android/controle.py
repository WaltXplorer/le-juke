"""Vérifie ce qu'Android 11+ exige avant d'accepter l'installation."""
import struct, sys, zipfile
f = sys.argv[1]; z = zipfile.ZipFile(f); b = open(f, 'rb').read()
assert z.testzip() is None, 'archive abîmée'
i = z.getinfo('resources.arsc'); o = i.header_offset
d = o + 30 + sum(struct.unpack('<HH', b[o+26:o+30]))
assert i.compress_type == 0, 'resources.arsc est compressé'
assert d % 4 == 0, "resources.arsc n'est pas aligné sur 4 octets"
assert z.read('classes.dex')[:4] == b'dex\n', 'code Android invalide'
print('contrôle installation : OK')
