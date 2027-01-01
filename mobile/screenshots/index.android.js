import { registerRootComponent } from 'expo';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { selectAndroidScreen } from './captureScreen';
import scenes from './store-scenes.json';

function AndroidCapture() {
  const [Scene, setScene] = useState(null);
  useEffect(() => {
    Linking.getInitialURL().then(url => {
      const route = Object.values(scenes).find(name => url === `bhcapture://screen/${name}`);
      if (!route) throw new Error('Invalid Borrowhood screenshot route');
      selectAndroidScreen(route);
      const app = require('./CaptureApp').default;
      setScene(() => app);
    });
  }, []);
  return Scene ? <Scene /> : null;
}

registerRootComponent(AndroidCapture);
