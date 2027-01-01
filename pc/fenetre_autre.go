//go:build !windows

package main

import "os"

// Sert aux essais : on note ce qui aurait été ouvert.
func fenetre(u string) {}
func ouvre(quoi string) error {
	return os.WriteFile(dossier+"/ouvert.txt", []byte(quoi), 0o600)
}
