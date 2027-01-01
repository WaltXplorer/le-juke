package main

import (
	"os"
	"os/exec"
	"path/filepath"
)

// La page s'affiche dans une fenêtre Edge dédiée, sans barre d'adresse et toujours en muet.
func fenetre(u string) {
	for _, v := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		p := filepath.Join(os.Getenv(v), "Microsoft", "Edge", "Application", "msedge.exe")
		if os.Getenv(v) == "" {
			continue
		}
		if _, err := os.Stat(p); err != nil {
			continue
		}
		profil := filepath.Join(os.Getenv("LOCALAPPDATA"), "Le Juke", "Fenetre")
		c := exec.Command(p, "--app="+u, "--user-data-dir="+profil, "--mute-audio", "--no-first-run", "--no-default-browser-check", "--window-size=1320,860",
			"--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-sync")
		if c.Start() == nil {
			c.Wait()
			return
		}
	}
	ouvre(u)
}

func ouvre(quoi string) error {
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", quoi).Start()
}
