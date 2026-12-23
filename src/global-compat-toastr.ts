// Script-tag build, loaded after notify3.global.js: window.toastr on top of notify3.
import { toastr } from './compat/toastr';

(window as unknown as { toastr: typeof toastr }).toastr = toastr;
