import CurlTransport from './transport.mjs?v=9';
const requestHeaders=entries=>{
  const headers=Object.create(null);
  for(const [name,value] of entries){
    const key=name.toLowerCase();
    headers[key]=headers[key]?headers[key]+(key==='cookie'?'; ':', ')+value:value;
  }
  return headers;
};
export default class AlphaTransport extends CurlTransport {
  async request(remote,method,body,headers,signal){
    const response=await super.request(remote,method,body,requestHeaders(headers),signal);
    response.headers=Object.entries(response.headers).flatMap(([name,values])=>(Array.isArray(values)?values:[values]).map(value=>[name,value]));
    return response;
  }
  connect(url,protocols,headers,onopen,onmessage,onclose,onerror){
    return super.connect(url,protocols,requestHeaders(headers),protocol=>onopen(protocol,''),onmessage,onclose,onerror);
  }
}
