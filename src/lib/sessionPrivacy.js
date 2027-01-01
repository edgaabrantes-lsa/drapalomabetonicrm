import {queryClientInstance} from './query-client';
export function clearPrivateSession(){
  queryClientInstance.clear();
  for(const key of ['portal_token','healthivo_invite']) {
    try{sessionStorage.removeItem(key)}catch{}
  }
}
