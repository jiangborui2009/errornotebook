package com.shiyi.wrongbook;

import android.app.Application;

public class ShiyiApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        AssetServer.start(this);
    }
}
