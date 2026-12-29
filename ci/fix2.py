import sys
p=sys.argv[1]; s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
rep('''        scroll-padding-bottom: calc(110px + env(safe-area-inset-bottom, 0px));
      }
''','''        scroll-padding-top: env(safe-area-inset-top, 0px);
        scroll-padding-bottom: calc(110px + env(safe-area-inset-bottom, 0px));
      }
''')
rep('''          env(safe-area-inset-left, 0);
      }
''','''          env(safe-area-inset-left, 0);
      }

      /* The page scrolls behind the iOS status bar. Cover that strip so the clock and battery stay readable. */
      body::before {
        content: "";
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        z-index: 900;
        height: env(safe-area-inset-top, 0px);
        background: var(--bg);
        background: color-mix(in srgb, var(--bg) 82%, transparent);
        -webkit-backdrop-filter: blur(16px);
        backdrop-filter: blur(16px);
        pointer-events: none;
      }
''')
if '.expanded7' in s:
    rep('''      .expanded7 #chart {height:55vh}
''','''      .expanded7 #chart {height:55vh}
      body:has(.expanded7)::before {z-index:3001}
''')
open(p,'w').write(s)
