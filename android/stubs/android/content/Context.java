package android.content;
public abstract class Context{public abstract android.content.res.AssetManager getAssets();public abstract android.content.pm.PackageManager getPackageManager();public abstract ContentResolver getContentResolver();public abstract void startActivity(Intent i);public abstract Object getSystemService(String n);}
