/** One entry on each line: name|meaning. Taken from the IANA registries and the HTTP RFCs. */

export const STATUS = `100 Continue|The server has the headers; send the body.
101 Switching Protocols|The server is changing protocol, as asked with Upgrade.
102 Processing|WebDAV: still working, no response yet.
103 Early Hints|Headers to preload from while the final response is prepared.
200 OK|The request succeeded.
201 Created|A new resource was made; Location often says where.
202 Accepted|Taken for processing, which has not finished.
203 Non-Authoritative Information|A proxy changed the response from the origin.
204 No Content|Success with no body.
205 Reset Content|Success; the client should clear the form.
206 Partial Content|Part of the resource, in answer to a Range request.
207 Multi-Status|WebDAV: several results in one body.
208 Already Reported|WebDAV: these members were listed earlier.
226 IM Used|The response is a delta against an earlier version.
300 Multiple Choices|Several representations are available.
301 Moved Permanently|Use the new address from now on. A POST may become GET.
302 Found|Temporarily elsewhere. A POST may become GET.
303 See Other|Fetch the other address with GET, often after a POST.
304 Not Modified|The cached copy is still good.
305 Use Proxy|Deprecated. Do not use.
307 Temporary Redirect|Temporarily elsewhere; keep the method and body.
308 Permanent Redirect|Moved for good; keep the method and body.
400 Bad Request|The request is malformed.
401 Unauthorized|Authentication is missing or wrong.
402 Payment Required|Reserved; some APIs use it for billing limits.
403 Forbidden|Understood, but you are not allowed.
404 Not Found|Nothing exists at this address.
405 Method Not Allowed|This address does not take that method; see Allow.
406 Not Acceptable|No representation matches the Accept headers.
407 Proxy Authentication Required|Sign in to the proxy first.
408 Request Timeout|The client took too long to send the request.
409 Conflict|The request clashes with the current state.
410 Gone|Removed on purpose and not coming back.
411 Length Required|Send a Content-Length header.
412 Precondition Failed|A condition such as If-Match was not met.
413 Content Too Large|The body is bigger than the server accepts.
414 URI Too Long|The address is too long.
415 Unsupported Media Type|The body's format is not accepted.
416 Range Not Satisfiable|The asked range is outside the resource.
417 Expectation Failed|The Expect header cannot be met.
418 I'm a teapot|A joke from RFC 2324, reserved.
421 Misdirected Request|This server cannot answer for that host.
422 Unprocessable Content|Well formed, but the values are not valid.
423 Locked|WebDAV: the resource is locked.
424 Failed Dependency|WebDAV: an earlier action failed.
425 Too Early|Refused because the request could be replayed.
426 Upgrade Required|Switch to another protocol.
428 Precondition Required|Send a conditional request, to avoid lost updates.
429 Too Many Requests|Rate limit reached; see Retry-After.
431 Request Header Fields Too Large|The headers, often cookies, are too big.
451 Unavailable For Legal Reasons|Blocked for a legal demand.
500 Internal Server Error|The server failed unexpectedly.
501 Not Implemented|The server does not support this method.
502 Bad Gateway|A proxy got an invalid response from upstream.
503 Service Unavailable|Down or overloaded for now; see Retry-After.
504 Gateway Timeout|A proxy waited too long for upstream.
505 HTTP Version Not Supported|That HTTP version is not served.
506 Variant Also Negotiates|A content negotiation setup error.
507 Insufficient Storage|WebDAV: no room to store it.
508 Loop Detected|WebDAV: the request goes round in a loop.
510 Not Extended|Obsoleted extension framework.
511 Network Authentication Required|Sign in to the network, as on public Wi-Fi.`;

export const METHODS = `GET|Fetch a resource. Safe, idempotent and cacheable.
HEAD|Like GET but headers only. Safe and idempotent.
POST|Send data to be processed, often creating something. Not idempotent.
PUT|Create or replace the resource at this address. Idempotent.
PATCH|Change part of a resource. Not necessarily idempotent.
DELETE|Remove the resource. Idempotent.
CONNECT|Open a tunnel through a proxy, used for HTTPS.
OPTIONS|Ask what is allowed; browsers use it for CORS preflight. Safe.
TRACE|Echo the request back for testing. Safe; usually disabled.`;

export const HEADERS = `Accept|Request: media types the client can read.
Accept-Encoding|Request: compressions the client can read, such as gzip and br.
Accept-Language|Request: preferred languages.
Accept-Ranges|Response: whether Range requests work, usually bytes.
Access-Control-Allow-Credentials|CORS response: cookies may be sent.
Access-Control-Allow-Headers|CORS response: request headers that are allowed.
Access-Control-Allow-Methods|CORS response: methods that are allowed.
Access-Control-Allow-Origin|CORS response: which origin may read this.
Access-Control-Expose-Headers|CORS response: headers scripts may read.
Access-Control-Max-Age|CORS response: seconds to cache the preflight.
Access-Control-Request-Headers|CORS preflight: headers the request will send.
Access-Control-Request-Method|CORS preflight: method the request will use.
Age|Response: seconds the copy has been in a cache.
Allow|Response: methods this address takes.
Alt-Svc|Response: another way to reach the service, such as HTTP/3.
Authorization|Request: credentials, such as Bearer or Basic.
Cache-Control|Both: caching rules, such as max-age, no-cache, no-store.
Connection|Both: keep-alive or close, in HTTP/1.1.
Content-Disposition|Response: show inline or download, with a file name.
Content-Encoding|Both: compression applied to the body.
Content-Language|Both: language of the body.
Content-Length|Both: size of the body in bytes.
Content-Location|Response: address of this representation.
Content-Range|Response: which part of the resource is sent.
Content-Security-Policy|Response: where the page may load code and data from.
Content-Type|Both: media type of the body.
Cookie|Request: cookies for this site.
Cross-Origin-Embedder-Policy|Response: require other resources to opt in to embedding.
Cross-Origin-Opener-Policy|Response: separate the page from other windows.
Cross-Origin-Resource-Policy|Response: who may load this resource.
Date|Both: when the message was made.
ETag|Response: version mark of the resource, used for caching.
Expect|Request: usually 100-continue before a large body.
Expires|Response: old way to say when the copy goes stale.
Forwarded|Request: the original client, as told by proxies.
From|Request: email of the person or robot's owner.
Host|Request: host and port asked for. Required in HTTP/1.1.
If-Match|Request: act only if the ETag matches.
If-Modified-Since|Request: send only if changed since this time.
If-None-Match|Request: send only if the ETag differs; gives 304.
If-Range|Request: resume a range only if unchanged.
If-Unmodified-Since|Request: act only if unchanged since this time.
Last-Modified|Response: when the resource last changed.
Link|Response: related links, such as preload or next page.
Location|Response: where to go, or what was created.
Max-Forwards|Request: hop limit for TRACE and OPTIONS.
Origin|Request: scheme, host and port the request came from.
Permissions-Policy|Response: which browser features the page may use.
Proxy-Authenticate|Response: how to sign in to the proxy.
Proxy-Authorization|Request: credentials for the proxy.
Range|Request: ask for part of a resource.
Referer|Request: the page the request came from (spelled this way).
Referrer-Policy|Response: how much of the Referer to send.
Retry-After|Response: how long to wait before trying again.
Sec-Fetch-Dest|Request: what the response will be used as.
Sec-Fetch-Mode|Request: navigate, cors, no-cors and so on.
Sec-Fetch-Site|Request: same-origin, same-site, cross-site or none.
Sec-Fetch-User|Request: the navigation came from a user action.
Sec-WebSocket-Accept|Response: proof in the WebSocket handshake.
Sec-WebSocket-Key|Request: random value in the WebSocket handshake.
Sec-WebSocket-Protocol|Both: chosen WebSocket subprotocol.
Server|Response: software of the server.
Server-Timing|Response: timing figures for developer tools.
Set-Cookie|Response: store a cookie (HttpOnly, Secure, SameSite).
Strict-Transport-Security|Response: always use HTTPS for this site.
TE|Request: transfer codings the client accepts.
Trailer|Both: headers that follow a chunked body.
Transfer-Encoding|Both: how the body is framed, such as chunked.
Upgrade|Both: switch protocol, such as to websocket.
User-Agent|Request: the client software.
Vary|Response: request headers that change the response, for caches.
Via|Both: proxies the message went through.
WWW-Authenticate|Response: how to sign in, sent with 401.
X-Content-Type-Options|Response: nosniff stops type guessing.
X-Forwarded-For|Request: client address as told by proxies. Not standard.
X-Forwarded-Host|Request: original Host before a proxy. Not standard.
X-Forwarded-Proto|Request: original scheme before a proxy. Not standard.
X-Frame-Options|Response: whether the page may be framed.`;

/** name|extensions */
export const MIME = `text/plain|txt
text/html|html htm
text/css|css
text/javascript|js mjs
text/csv|csv
text/markdown|md markdown
text/calendar|ics
text/vcard|vcf
text/xml|
text/event-stream|
application/json|json
application/ld+json|jsonld
application/manifest+json|webmanifest
application/problem+json|
application/xml|xml
application/xhtml+xml|xhtml
application/rss+xml|rss
application/atom+xml|atom
application/yaml|yaml yml
application/toml|toml
application/sql|sql
application/wasm|wasm
application/pdf|pdf
application/rtf|rtf
application/zip|zip
application/gzip|gz
application/x-tar|tar
application/x-bzip2|bz2
application/x-7z-compressed|7z
application/vnd.rar|rar
application/zstd|zst
application/epub+zip|epub
application/java-archive|jar
application/octet-stream|bin
application/x-www-form-urlencoded|
application/x-sh|sh
application/msword|doc
application/vnd.ms-excel|xls
application/vnd.ms-powerpoint|ppt
application/vnd.openxmlformats-officedocument.wordprocessingml.document|docx
application/vnd.openxmlformats-officedocument.spreadsheetml.sheet|xlsx
application/vnd.openxmlformats-officedocument.presentationml.presentation|pptx
application/vnd.oasis.opendocument.text|odt
application/vnd.oasis.opendocument.spreadsheet|ods
application/vnd.oasis.opendocument.presentation|odp
application/vnd.android.package-archive|apk
multipart/form-data|
multipart/byteranges|
image/png|png
image/jpeg|jpg jpeg
image/gif|gif
image/webp|webp
image/avif|avif
image/svg+xml|svg
image/bmp|bmp
image/tiff|tif tiff
image/vnd.microsoft.icon|ico
image/heic|heic
image/apng|apng
audio/mpeg|mp3
audio/mp4|m4a
audio/aac|aac
audio/ogg|ogg oga opus
audio/wav|wav
audio/webm|weba
audio/flac|flac
audio/midi|mid midi
video/mp4|mp4
video/webm|webm
video/ogg|ogv
video/mpeg|mpeg mpg
video/quicktime|mov
video/x-msvideo|avi
video/x-matroska|mkv
video/mp2t|ts
font/woff|woff
font/woff2|woff2
font/ttf|ttf
font/otf|otf`;
