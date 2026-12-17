"""Read only the configured shop Page. Never return or log provider credentials."""
import re
import requests

GRAPH = "https://graph.facebook.com/v27.0/"
MESSAGES = {
    'missing_token':'Chưa cấp quyền đọc fanpage cho ứng dụng.',
    'expired':'Mã truy cập đã hết hạn. Cần cấp lại quyền trên Meta.',
    'invalid_token':'Meta không chấp nhận mã truy cập hiện tại. Cần xác thực lại.',
    'wrong_page':'Mã này chưa cho phép đọc đúng Trang dalgom coffee.',
    'read_denied':'Meta chưa cấp quyền đọc bài đăng của Trang.',
    'limited':'Meta đang giới hạn lượt đọc. Hãy thử lại sau.',
    'network_error':'Chưa nhận được phản hồi hợp lệ từ Meta.',
}


class PageError(Exception):
    pass


def _get(path, token, **params):
    with requests.get(GRAPH+path,headers={'Authorization':'Bearer '+token},params=params,
                      timeout=(4,10),allow_redirects=False) as res:
        doc=res.json()
        if not isinstance(doc,dict):
            raise PageError('network_error')
        if res.status_code!=200 or 'error' in doc:
            err=doc.get('error') or {}
            code=err.get('code')
            if code in (102,190):
                raise PageError('expired' if err.get('error_subcode')==463 else 'invalid_token')
            if res.status_code==429 or code in (4,17,32,613):
                raise PageError('limited')
            raise PageError('network_error' if res.status_code>=500 else 'read_denied')
        return doc


def _page_token(token,page_id):
    identity=_get('me',token,fields='id')
    if str(identity.get('id',''))==page_id:
        return token
    # A User token may already have delegated read access. Look up ONLY this Page,
    # without listing personal data, other Pages, messages or commenter names.
    try:
        grant=_get(page_id,token,fields='id,access_token')
    except PageError as err:
        if str(err)=='read_denied':
            raise PageError('wrong_page') from None
        raise
    delegated=grant.get('access_token')
    if str(grant.get('id',''))!=page_id or not isinstance(delegated,str) or not delegated:
        raise PageError('wrong_page')
    return delegated


def read_page(secret,page_id):
    token=re.sub(r'^Bearer\s+','',secret.strip().strip('"\'').strip(),flags=re.I)
    try:
        if not token:
            raise PageError('missing_token')
        token=_page_token(token,page_id)
        fields='id,message,created_time,permalink_url'
        try:
            doc=_get(page_id+'/posts',token,fields=fields+',comments.limit(0).summary(true){id}',limit=10)
        except PageError as err:
            if str(err)!='read_denied':
                raise
            # A narrower grant can still provide the shop's own posts.
            doc=_get(page_id+'/posts',token,fields=fields,limit=10)
        if not isinstance(doc.get('data'),list):
            raise PageError('network_error')
        posts=[]
        for item in doc['data'][:10]:
            if not isinstance(item,dict) or not str(item.get('id','')).startswith(page_id+'_'):
                continue
            count=((item.get('comments') or {}).get('summary') or {}).get('total_count')
            link=str(item.get('permalink_url',''))
            posts.append(dict(id=item['id'],message=str(item.get('message') or '')[:900],
                              created_time=item.get('created_time'),
                              url=link if re.match(r'https://(?:www\.|m\.)?facebook\.com/',link) else '',
                              comments=count if type(count) is int and count>=0 else None))
        return dict(state='connected',page='dalgom coffee',posts=posts,error=None)
    except PageError as err:
        state=str(err)
    except (requests.RequestException,TypeError,ValueError,AttributeError):
        state='network_error'
    return dict(state=state,posts=[],error=MESSAGES[state])
