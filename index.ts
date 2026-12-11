import 'react-native-gesture-handler';
import { registerRootComponent } from 'expo';
import App from './App';

if (typeof document !== 'undefined') document.documentElement.lang = 'ko';

registerRootComponent(App);
