// Script-tag build, loaded after notify3.global.js: window.Swal on top of notify3.
import { Swal } from './compat/swal';

(window as unknown as { Swal: typeof Swal }).Swal = Swal;
