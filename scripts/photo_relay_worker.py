"""Local companion: authenticated claims, private downloads and image return."""
import argparse
import json
import os
import re
import sys
from pathlib import Path
import requests

ORIGIN = 'https://dalgom-ai-studio.onrender.com/api/photo-jobs/worker/'
PRIVATE = Path('/workspace/scratch/e6d33eb9d7cb/.gau-photo-private')


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('action', choices=('claim','complete','fail'))
    parser.add_argument('id')
    parser.add_argument('--attempt', type=int)
    parser.add_argument('--file', type=Path)
    parser.add_argument('--note', default='')
    args=parser.parse_args()
    if not re.fullmatch('[a-f0-9]{32}',args.id):
        return 2
    key=(PRIVATE/'key').read_text().strip()
    if len(key)<48:
        return 2
    path=ORIGIN+args.id
    headers={'Authorization':'Bearer '+key}
    if args.action=='claim':
        response=requests.post(path+'/claim',headers=headers,timeout=20,allow_redirects=False)
        if response.status_code!=200:
            print(json.dumps({'status':response.status_code}));return 0
        job=response.json()
        if job.get('id')!=args.id or type(job.get('attempt')) is not int:
            return 2
        folder=PRIVATE/args.id
        folder.mkdir(mode=0o700,exist_ok=True)
        for role in ('product','template'):
            if role not in job['assets']:
                continue
            image=requests.get(path+'/asset/'+role,headers=headers,timeout=20,allow_redirects=False)
            if image.status_code!=200 or len(image.content)>800000 or image.headers.get('Content-Type','').split(';')[0]!='image/jpeg':
                return 2
            filename=folder/(role+'.jpg')
            fd=os.open(filename,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
            with os.fdopen(fd,'wb') as f:
                f.write(image.content)
            job[role]=str(filename)
        print(json.dumps({'status':200,'id':args.id,'prompt':job['prompt'],'attempt':job['attempt'],
                          'product':job['product'],'template':job.get('template')},ensure_ascii=False))
        return 0
    if not args.attempt or (args.action=='complete' and not args.file):
        return 2
    data={'attempt':str(args.attempt),'note':args.note[:300]}
    if args.action=='complete':
        with args.file.open('rb') as handle:
            response=requests.post(path+'/finish',headers=headers,timeout=30,allow_redirects=False,
                                   data=data,files={'result':('poster.png',handle,'image/png')})
    else:
        response=requests.post(path+'/finish',headers=headers,timeout=20,allow_redirects=False,data=data)
    if response.status_code==204:
        for name in ('product.jpg','template.jpg'):
            (PRIVATE/args.id/name).unlink(missing_ok=True)
        try:
            (PRIVATE/args.id).rmdir()
        except OSError:
            pass
    print(json.dumps({'status':response.status_code}))
    return 0 if response.status_code==204 else 2

if __name__=='__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, requests.RequestException):
        print('{"status":"unavailable"}')
        sys.exit(2)
