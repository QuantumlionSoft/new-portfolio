// Oturumu kapatır ve çerezi siler.
import {COOKIE_NAME, oturumSil, cerezSil} from '../../utils/auth';

export default defineEventHandler((event) => {
  oturumSil(getCookie(event, COOKIE_NAME));
  cerezSil(event);
  return {ok: true};
});
