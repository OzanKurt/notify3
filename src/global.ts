// Script-tag build: window.notify3, $.notify3 when jQuery is loaded first, and toasts for `notify3` window events.
import { notify3 } from './index';
import './frameworks/jquery';

(window as unknown as { notify3: typeof notify3 }).notify3 = notify3;
notify3.listen();

export default notify3;
