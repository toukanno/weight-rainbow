import sys
p=sys.argv[1]; s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
rep('''      input::placeholder {
        color: var(--muted);''','''      /* The native iOS control ignores border-box, so width: 100% plus padding sticks out of the card. */
      input:is([type="date"], [type="time"], [type="month"]) {
        -webkit-appearance: none;
        appearance: none;
        min-width: 0;
      }

      input::placeholder {
        color: var(--muted);''')
def guard(sel):
    global s
    i=s.index(sel); assert s.count(sel)==1,sel
    j=s.index('}\n',i)+2; i=s.rindex('\n',0,i)+1
    block=s[i:j]
    s=s[:i]+'      @media (hover: hover) {\n'+''.join('  '+l for l in block.splitlines(True))+'      }\n'+s[j:]
rep('''      .note-tag:hover {''','''      /* iOS keeps :hover on whatever moves under the last tap, so limit it to devices with a pointer. */
      .note-tag:hover {''')
guard('      .record-delete:hover {')
guard('      body[data-theme="midnight"] .google-btn:hover {')
i=s.index('      .note-tag:hover {'); j=s.index('}\n',i)+2
s=s[:i]+'      @media (hover: hover) {\n'+''.join('  '+l for l in s[i:j].splitlines(True))+'      }\n'+s[j:]
open(p,'w').write(s)
