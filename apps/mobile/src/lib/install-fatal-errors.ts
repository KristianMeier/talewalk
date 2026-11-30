import { TEST_CRASH } from './config';
import { installFatalErrorAlert } from './fatal-errors';

installFatalErrorAlert();

if (TEST_CRASH) {
  setTimeout(() => {
    throw new Error('Deliberate test crash');
  }, 3000);
}
