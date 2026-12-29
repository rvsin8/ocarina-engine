"""Close-up sculpts for the family in PAPA. Same bone names, units and dress patterns
as the village cast. The eye and lip surfaces follow each individual cheek and jaw.
Run from the repo root with the dependencies in tools/sculpt/requirements.txt.
"""
import os
import sys
from copy import deepcopy
import numpy as np
from cast import CAST, OUT
from karwal_cast import CAST2
from human import Person, sym, interp
from mesher import Layer, build
from sdf import F, cap, chain, ell, gauss, mix, noise, rot, smax, smin, sph, srgb, ss

# The visible area between the lids, mouth seam and brows are grids. The second
# UV pair measures position between the two rims, independently of the atlas.
EYE, MOUTH, BROW = 0, 1, 2
REGIONS = dict(head=1, hands=2, hair=3, gear=4, top=5, jacket=5, wool=5, legs=5, feet=6, bodyskin=2, shins=2)

class Family(Person):
    def Q(self, points):
        # Keep the neck narrow relative to the shoulders even on the smallest
        # child. The original young-face adjustment continued down the chest.
        q = (points - self.hp.astype(F)) / F(self.hs)
        y = q[:, 1]
        y -= self.young * .15 * np.clip(.09 - y, 0, .10)
        return q

    def neck(self, q):
        r = (.039 if self.fem else .048) * self.k ** .48 * self.girth ** .28
        return cap(q, (0, .056, -.016), (0, -.156, -.008), r, r * 1.02)

    def face(self, coords, detail=True):
        q = sym(coords)
        x, y, z = q.T
        w, j, a, young = self.fw, self.jaw, self.age, self.young
        # Rounded forehead, cheek and jaw meet in a continuous, lightly tapered plane.
        d = ell(q, (0, .121, -.004), (.077*w, .093, .094))
        d = smin(d, ell(q, (0, .067, .018), ((.069+.003*young)*w, .058, .067)), .035)
        d = smin(d, ell(q, (0, .045, .033), ((.060+.005*young)*w*j, .046, .054)), .023)
        d = smin(d, ell(q, (0, .016-self.chin, .064), (.033*j, .0235, .025)), .020)
        d = smin(d, cap(q, (.053*w*j, .044, .009), (.024*j, .014, .058), .0155), .023)
        d = smin(d, ell(q, (.034*w, .067, .052), (.0315, .027, .027+.002*self.cheek)), .020)
        # A shallow orbital basin with a roll of flesh above and below the eye.
        d += .0047*gauss(q, (.0315*w, .095, .083), (.024, .0165, .040))
        d -= .0028*gauss(q, (.031*w, .112, .081), (.027, .009, .040))
        t = (x-.0315*w) / (.0168*self.eye)
        arc = np.maximum(0, 1.-t*t)**.72
        line = .0935 + self.tilt*t
        d -= .0019*arc*np.exp(-((y-line-self.upper*arc)/.0042)**2)*ss(.044, .062, z)
        d -= .0011*arc*np.exp(-((y-line+self.lower*arc)/.0042)**2)*ss(.044, .062, z)
        d += .00085*arc*np.exp(-((y-line-self.upper*arc-.005)/.002)**2)*ss(.044, .062, z)
        # Nose bridge, tip and nostril wings vary with the person's age.
        tip = .107 + .009*(self.nw-1) - .003*young
        d = smin(d, cap(q, (0, .110, .078), (0, .069-self.nl, tip), .006, .009*self.nw), .012)
        d = smin(d, ell(q, (0, .066-self.nl, tip-.002), (.011*self.nw, .0085, .010)), .005)
        d = smin(d, ell(q, (.010*self.nw, .063-self.nl, .096), (.0072*self.nw, .006, .009)), .006)
        d = smax(d, -ell(q, (.0077*self.nw, .057-self.nl, .103), (.0037, .0037, .0048)), .002)
        # Cupid's bow, lower lip, dimple, and the fold above the chin.
        m = y - self.lipline(x)
        fall = np.exp(-(x/.023)**4)*ss(.06,.08,z)
        d -= fall*(.0051*np.exp(-((m-.003-.0012*np.sin(x*220))/.0048)**2)
                   +.0058*np.exp(-((m+.0045)/.0055)**2)-.0014*np.exp(-((m+.013)/.004)**2))
        d += .0018*gauss(q, (.024, .04, .088), (.005, .005, .02))
        if a and detail:
            d += a*.0015*np.exp(-((x-.021-(.064-y)*.46)/.0038)**2)*ss(.029,.041,y)*ss(.072,.06,y)*ss(.05,.08,z)
            d += a*.0010*np.exp(-((y-.078+.003*np.cos(x*120))/.0024)**2)*ss(.012,.023,x)*ss(.064,.055,x)*ss(.042,.061,z)
        ear = ell(q, (.079*w, .086, -.005), (.010, .029, .018), rot(0, 25, 8))
        ear = smax(ear, -ell(q, (.086*w, .089, .002), (.007, .018, .011), rot(0, 24, 8)), .004)
        return smin(d, ear, .009)

    def lipline(self, x):
        return .0367 + .0037*self.smile*(x/.023)**2 + .0006*np.cos(x*270)

    def skinc(self, tone=None):
        base = super().skinc(tone)
        def colour(p, n):
            q = sym(self.Q(p))
            x,y,z = q.T
            tint = base(p,n)
            blush = gauss(q,(.046,.071,.075),(.024,.017,.033))
            crease = gauss(q,(.031,.103,.076),(.022,.011,.040))
            lip = np.exp(-((y-self.lipline(x))/.0075)**2-(x/.024)**6)*ss(.063,.085,z)
            tint = mix(tint, srgb('#a0443a')[None], lip*.45)
            tint *= 1. + blush[:,None]*np.array([.25,-.06,-.10],F)
            tint *= 1. - crease[:,None]*np.array([.11,.24,.29],F)
            return tint
        return colour

    def make_head(self):
        self.tilt = .0017 if self.fem else .0009
        self.upper = .0068*self.lidopen
        self.lower = .0059*self.lidopen
        lo, hi = np.array([-.105,-.19,-.12]), np.array([.105,.235,.135])
        head = Layer('head', .0020*self.hs, 6200, self.hp+lo*self.hs, self.hp+hi*self.hs, ao=.57)
        head.add(lambda p: smin(self.face(self.Q(p)), self.neck(self.Q(p)), .022)*self.hs, self.skinc(), self.bNeck, rough=.68)
        self.L.append(head)
        for feature in (EYE, MOUTH, BROW):
            self.patch(feature)

    def patch(self, kind):
        cols, rows = [(21,10),(21,5),(20,5)][kind]
        u, v = np.meshgrid(np.linspace(-1,1,cols), np.linspace(-1,1,rows))
        a = np.arange(cols*rows).reshape(rows,cols)[:-1,:-1].ravel()
        tris = np.stack([a,a+1,a+cols, a+cols,a+1,a+1+cols],1).reshape(-1,3)
        arc = np.maximum(.002, 1.-u*u)**.72
        if kind == EYE:
            x = .0315*self.fw+u*.0168*self.eye
            y = .0935 + self.tilt*u + arc*v*np.where(v>0, self.upper, self.lower)
            lift = .0015+.004*arc*(1.-v*v)
            def pigment(p,n):
                q = sym(self.Q(p))
                dx,dy = q[:,0]-.0315*self.fw, q[:,1]-.0935
                r = np.hypot(dx,dy)/self.eye
                colour = mix(srgb('#ead7bd')[None], srgb('#4d291a')[None], ss(.0098,.0089,r))
                return mix(colour, srgb('#130c0b')[None], ss(.0058,.0044,r))
        elif kind == MOUTH:
            x = u*.0225
            y = self.lipline(abs(x))+.0013*v*arc
            lift = .0015+.0005*arc
            pigment = '#592620'
        else:
            x = (.0325+u*.0225)*self.fw
            y = self.browline(x)+.0029*self.brow*v*arc*(1.-.35*u)
            lift = .0012+.0021*(1.-v*v)*arc
            pigment = self.browcol()
        # Intersect the signed-distance surface in head coordinates.
        q = np.stack([x,y,0*x],-1).reshape(-1,3).astype(F)
        lo, hi = np.full(len(q),.02), np.full(len(q),.14)
        for _ in range(13):
            q[:,2] = .5*(lo+hi)
            inside = self.face(q) < 0
            lo = np.where(inside,q[:,2],lo)
            hi = np.where(inside,hi,q[:,2])
        q[:,2] += lift.ravel()
        q[:,1] = np.where(q[:,1]<.09,.09+(q[:,1]-.09)/(1+self.young*.15),q[:,1])
        p = q.reshape(rows,cols,3)
        N = np.cross(np.gradient(p, axis=1),np.gradient(p, axis=0)).reshape(-1,3)
        N /= np.maximum(.0000000001,np.linalg.norm(N,axis=1,keepdims=True))
        uv = np.stack([.75+.23*u, .19+kind*.31+.145*v],-1).reshape(-1,2)
        if kind != MOUTH:
            tris = np.vstack([tris, tris[:,::-1]+len(q)])
            q = np.vstack([q,q*[-1,1,1]])
            N = np.vstack([N,N*[-1,1,1]])
            uv = np.vstack([uv, uv-[.5,0]])
        V = (q*self.hs+self.hp).astype(F)
        layer = Layer(['eye','mouth','brow'][kind],.001,len(tris),V.min(0),V.max(0),ao=.18)
        layer.mesh = V,tris.astype(np.int64),N.astype(F),uv
        layer.add(None,pigment,'head',rough=.42 if kind==EYE else .67)
        self.L.append(layer)

    def beardzone(self, q):
        if self.beard not in ('short', 'full'):
            return super().beardzone(q)
        # Follow the jaw in profile, past the point where the projected
        # width of the cheek doubles back. Define the mouth opening only
        # on the front, leaving a continuous volume below the ears.
        x,y,z = np.abs(q[:,0]),q[:,1],q[:,2]
        moustache = interp(x,[0,.012,.023,.032,.046,.068],
                            [.054,.055,.049,.040,.042,.050])
        side = interp(z,[-.01,.006,.018,.026,.035,.052,.073],
                         [.075,.091,.099,.087,.069,.054,.039])
        edge = moustache + (side-moustache)*ss(.067,.033,z)
        edge += .00082*noise(q,(275,72,220))
        back = interp(y,[-.05,-.015,.008,.028,.061,.083,.105],
                        [.049,.020,.001,-.002,.004,.009,.014])
        lip = .008*(np.sqrt((x/.023)**2+((y-self.lipline(x))/.0094)**2)-1)
        lower = -.042 if self.beard=='full' else -.021
        d = np.maximum(np.maximum(y-edge,lower-y),back-z)
        return np.maximum(d,np.where(z>.056,-lip,-1.))

    def make_hair(self):
        # Brows are fitted separately. Avoid a second, disconnected ridge.
        width, self.brow = self.brow, 0
        super().make_hair()
        self.brow = width

    def make_shoes(self, layer):
        if not self.__dict__.get('wrestler'):
            return super().make_shoes(layer)
        # Build one surface from the shorts to the toes. Separate ankle
        # shells split as soon as the lead knee closes in a clinch.
        self.L=[l for l in self.L if l.name!='shins']
        k=self.k
        g=.69+.31*self.g
        layer.hi[1]=self.y(.69)
        def local(p):
            return np.stack([np.abs(p[:,0])-self.hx,p[:,1],p[:,2]],1).astype(F)/k
        def foot(p):
            q=local(p)
            heel=ell(q,(0,.034,-.024),(.039,.04,.045))
            calf=chain(q,[(0,.055,-.014),(.001,.119,-.010),(.003,.198,-.007),
                          (.006,.310,-.014),(0,.392,-.005),(0,.461,.007),(0,.60,.005)],
                       np.array([.034,.033,.042,.057,.051,.053,.058])*g,.015)
            calf=smin(calf,ell(q,(-.016,.314,-.043),(.038,.087,.037)),.012)
            calf=smin(calf,ell(q,(.008,.307,-.048),(.045,.099,.035)),.011)
            d=smin(heel,calf,.014)
            instep=cap(q,(0,.053,.003),(.003,.031,.088),.042,.031)
            d=smin(d,instep,.016)
            d=smin(d,ell(q,(.004,.023,.112),(.055,.026,.054)),.013)
            for x,z,r in [(-.033,.170,.0164),(-.007,.17,.0124),
                          (.015,.162,.0117),(.034,.152,.0104),(.051,.138,.0094)]:
                digit=cap(q,(x*.86,.021,.113),(x,.005+r,z),r*1.03,r)
                d=smin(d,digit,.0024)
            arch=.01*gauss(q,(-.028,.004,.039),(.043,.021,.04))
            return smax(d,.001+arch-q[:,1],.004)*k
        skin=self.skinc()
        def colour(p,n):
            q=local(p)
            clay=ss(.056,.003,q[:,1])*(.36+.19*noise(p,114))
            return mix(skin(p,n),srgb('#bb845c')[None],clay)
        layer.voxel=.0037
        layer.tris=3270
        layer.add(foot,colour,self.bLeg,rough=.78)

    def arms_skin(self, layer):
        if not self.__dict__.get('wrestler'):
            return super().arms_skin(layer)
        # Bare shoulders need the deltoid, a tapered elbow and two masses
        # in the forearm. The hand and wrist keep the campaign grip lengths.
        u,v,w=self.S,self.E,self.W
        r=self.k**.58 * (self.girth/1.2)**.76
        layer.hi[1]=self.y(1.54)
        def skin(p):
            q=sym(p)
            upper=v-u
            lower=w-v
            d=chain(q, [u*[.74,1,1],u,u+.24*upper,u+.54*upper,u+.82*upper,v,
                        v+.21*lower,v+.51*lower,v+.81*lower,w],
                np.array([.053,.064,.061,.058,.046,.042,.051,.045,.033,.028])*r,.014)
            for point,radius in [(u+upper*.11+[.009,.007,.001],.066),
                                (u+upper*.48+[-.002,.002,.016],.054),
                                (u+upper*.42+[.003,.002,-.016],.053),
                                (v+lower*.29+[.002,.004,.008],.048)]:
                d=smin(d,sph(q,point,radius*r),.017)
            return smin(d,self.hand(q),.014)
        base=self.skinc()
        def colour(p,n):
            q=sym(p)
            # Sun over the shoulders, a little warmth over the elbow and
            # knuckles and two faint creases on the inside of the wrist.
            el=np.linalg.norm(q-v,axis=1)/(.051*r)
            u=(q-w.astype(F)) @ self.dir.astype(F)
            warm=np.exp(-el**2)+.7*np.exp(-((u-.086)/.013)**2)
            line=np.exp(-((u+.011)/.0022)**2)+np.exp(-((u+.023)/.0027)**2)
            return (base(p,n)*(1.+warm[:,None]*np.array([.09,-.09,-.12],F))
                    *(1.-.095*line)[:,None])
        layer.add(skin,colour,self.bArm,rough=.68)

    def fabric(self, col, kind='plain', **o):
        fabric = super().fabric(col,kind,**o)
        if self.__dict__.get('wrestler') and col==self.top['c']:
            def edging(p,n):
                x,y,z=p.T
                # Blue, red or gold cotton, with a bound V and ribbed hem.
                near=ss(.036,.009,abs(abs(x)-.42*(y-self.y(1.30))))*ss(0,.059,z)*ss(self.y(1.28),self.y(1.31),y)
                hem=abs(y-self.y(.911))
                stripes=ss(.012,.002,hem)+ss(.006,.002,abs(hem-.018))
                rib=.934+.06*np.sin(215*x+12*z)
                return fabric(p,n)*(rib-.31*near-.29*stripes)[:,None]
            return edging
        if self.__dict__.get('school') and col == self.top['c']:
            # Flat-felled seams and a shallow centre pleat across the boy's
            # shoulder blades. The back yoke continues around to the front.
            def cotton(p,n):
                x,h,z = p.T/self.k
                h = (p[:,1]-self.y(1.34))/self.k
                c = fabric(p,n)
                yoke = h+.030*np.cos(x*10.)
                panel = ss(.19,.156,abs(x))*ss(-.06,-.09,z)
                tuck = ss(.05,.012,abs(x))*ss(-.18,-.04,h)*ss(.005,-.016,yoke)
                hem = ss(.012,.002,abs((p[:,1]-self.y(.859))/self.k))
                fold = np.cos((x+.06*h)*200.)*.11*tuck
                seam = ss(.009,.002,abs(yoke))*.19+.06*ss(.014,.009,abs(yoke))
                detail = panel*(fold+ss(.026,.00,yoke)*.11-seam)
                return c*(1.+detail-.14*hem)[:,None]
            return cotton
        if self.__dict__.get('kurta_seams') and col == self.top['c']:
            # The two pale outfits need a stitched hem. Running
            # stitch is close in value to the cloth even in the midday sun.
            def weave(p,n):
                x,y,z=p.T/self.k
                h=(p[:,1]-self.y(.55))/self.k
                seams=ss(.012,.001,abs(h-.024))*.21+ss(.008,.001,abs(h-.047))*.16
                folds=np.cos(x*157.+h*5.+.3*np.sin(x*43.))*.046*ss(.58,.29,h)
                pleat=ss(.016,.001,abs(abs(x)-.14))*ss(.68,.45,h)
                c=fabric(p,n)
                return c*(1.+folds-seams-.074*pleat)[:,None]
            return weave
        stripe = self.__dict__.get('wool')
        if not stripe or kind != 'heather':
            return fabric
        # A yoke of counted-thread diamonds, two contrasting rows and a
        # ribbed hem. The yarn follows the chest across the raglan seam.
        gold,light = map(srgb,stripe)
        def wool(p,n):
            c = fabric(p,n)
            x,y,z = p.T/self.k
            h = (p[:,1]-self.y(1.29))/self.k + .38*x**2
            a = np.arctan2(x,z)
            stitch = .9+.1*np.sin(480*a+np.sin(350*h))
            if self.knit == 'bands':
                # Gagan has broad bands on the upper arms and two
                # narrow stripes across the chest of a hand-me-down.
                c = mix(c,srgb('#183867')[None],.82*ss(.075,.061,abs(h)))
                c = mix(c,light[None],ss(.013,.006,abs(abs(h)-.045))*.95)
                c = mix(c,gold[None],.93*ss(.014,.004,abs(h+.08)))
                band = ss(.019,.01,abs(abs(x)-.434))*ss(.5,.22,abs(h))
                return mix(c,light[None],.74*band)*stitch[:,None]
            if self.knit == 'shawl':
                # Only the cuff and hem carry contrasting yarn. A
                # muted check continues through the cardigan.
                hem = ss(.022,.012,abs((p[:,1]-self.y(.85))/self.k))
                u = ss(.09,.01,abs(((a*5/np.pi+.5)%1)-.5))
                v = ss(.11,.02,abs((9*h+.5)%1-.5))
                c = mix(c,light[None],np.maximum(.22*u,.21*v))
                return mix(c,gold[None],hem*.79)*stitch[:,None]
            u = np.abs((a*10/np.pi+.5)%1-.5)
            diamond = u+abs(h)*7
            edge = ss(.009,.001,abs(abs(h)-.069))
            c = mix(c,light[None],.88*ss(.095,.018,abs(diamond-.33)))
            c = mix(c,gold[None],ss(.20,.13,diamond)+.78*edge)
            hem = abs((p[:,1]-self.y(.88))/self.k)
            c = mix(c,light[None],ss(.012,.004,abs(hem-.017))*.67)
            return c*stitch[:,None]
        return wool

    def make_jewels(self, h):
        super().make_jewels(h)
        if self.glasses != 'thin':
            return
        # Keep both rims and temples connected at the bridge. The wire
        # needs a finer sample than the much larger necklace layer.
        frames=next(layer for layer in self.L if layer.name=='jewel')
        frames.lo=self.hp+np.array([-.102,.054,-.04])*self.hs
        frames.hi=self.hp+np.array([.102,.132,.122])*self.hs
        frames.voxel=.00125*self.hs
        frames.tris=2250
        wire=frames.parts[0].sdf
        frames.parts[0].sdf=lambda p: wire(p)-.00067*self.hs

    def make_headgear(self):
        if self.headgear == 'scarf':
            super().make_headgear()
            veil = next(g for g in self.L if g.name=='gear')
            shape, colour = veil.parts[0].sdf, veil.parts[0].color
            # The dupatta comes down over both ears in one continuous fold.
            def wrapped(p):
                q = sym(self.Q(p))
                flap = ell(q,(.086,.082,-.005),(.014,.079,.048))
                return smin(shape(p),flap*self.hs,.012*self.hs)
            def border(p,n):
                q = sym(self.Q(p))
                x,y,z=q.T
                h = np.hypot(x, .82*(y-.088))-.077
                edge = ss(.011,.003,abs(h-.012))*ss(.004,.065,z)*ss(.055,.082,y)
                return mix(colour(p,n),srgb('#ad6834')[None],.65*edge)
            veil.parts[0].sdf = wrapped
            veil.parts[0].color = border
            return
        if self.headgear != 'turban_round' or not self.young:
            super().make_headgear()
            if self.hairstyle == 'tied':
                bow = Layer('ribbon',.0028,420,self.hp+[-.12,-.02,-.255],self.hp+[.12,.20,-.044])
                def ribbon(p):
                    q = self.Q(p)
                    wings = ell(sym(q),(.019,.103,-.130),(.019,.013,.008),rot(0,17,22))
                    return smin(wings,sph(q,(0,.10,-.132),.008),.003)*self.hs
                bow.add(ribbon,'#e49933','head')
                self.L.append(bow)
            return
        # Child's patka. A gathered crown, joora, narrow lower band and tied ends.
        def cloth(p):
            q = self.Q(p)
            x,y,z = q.T
            a = np.arctan2(x,z)
            hem = interp(abs(a), [0,.62,1.2,1.7,2.4,3.15],[.141,.135,.105,.090,.071,.052])
            fold = y-hem+.002*np.sin(a*4.)
            body = ell(q,(0,.155,-.006),(.092,.087,.107))
            body += .0013*np.cos(7*a + 34*y)*ss(.18,.25,y)
            body = smin(body,ell(q,(0,.224,.042),(.047,.037,.052)),.011)
            body -= .0028*np.exp(-((fold-.008)/.005)**2)
            body -= .0015*np.exp(-((fold-.020-.01*x)/.005)**2)
            body = smax(body,hem-y,.009)
            knot = ell(q,(0,.086,-.097),(.024,.020,.024))
            end = cap(q,(-.010,.08,-.095),(-.035,.046,-.085),.012,.006)
            return smin(smin(body,knot,.007),end,.006)*self.hs
        def pigment(p,n):
            q = self.Q(p)
            angle = np.arctan2(q[:,0],q[:,2])
            k = .92+.065*np.sin(angle*13+q[:,1]*120)+.025*noise(q,200)
            return srgb(self.gearcol)[None]*k[:,None]
        gear = Layer('gear',.0032*self.hs,2500,self.hp+[-.18,-.03,-.18],self.hp+[.18,.42,.2])
        gear.add(cloth,pigment,'head',rough=.89)
        self.L.append(gear)

    def torso(self, p, ease=.014, hem=.88, **measurements):
        d=super().torso(p,ease,hem,**measurements)
        if self.__dict__.get('shawl_sleeve') and hem==self.top['hem']:
            # The kurta has a full cuff under Bapu's short wool wrap. Thin
            # only the upper sleeve and the armpit where the layers pinch
            # as he sets his hands on his knees. Keep the placket exposed.
            x=np.abs(p[:,0])/self.k
            sleeve=ss(.072,.139,x)*ss(.491,.385,x)
            under=sleeve*ss(self.y(1.025),self.y(1.145),p[:,1])
            d+=.021*self.k*under
        return d

    def legs(self, p, **measurements):
        d = super().legs(p, **measurements)
        # Taper the hidden part of the waistband under the shirt, and
        # gather Deepo's salwar just above the lower edge of her tunic.
        if self.__dict__.get('school'):
            d += .016*ss(self.y(.77),self.y(.87),p[:,1])
        if self.__dict__.get('tunic'):
            d += .017*ss(self.y(.53),self.y(.67),p[:,1])
        return d

    def winter(self):
        # Mithi's shawl is wound twice and tucked under her chin. Make the
        # bunching asymmetric so its short end is visible from behind.
        y = self.y(1.439)
        shawl = Layer('wool', .003, 1390, [-.154,y-.11,-.14],[.154,y+.064,.14])
        def folds(p):
            x,h,z = p.T
            h = h-y
            a = np.arctan2(x,z)
            l = np.hypot(x*.84,z+.004)
            wrap = np.hypot((l-.066)*.92,(h-.009-.103*x+.011*np.cos(a))*.82)-.016
            tuck = np.hypot(l-.076,(h+.012+.096*x+.011*np.cos(a))*.86)-.018
            lower = np.hypot(l-.090,(h+.032+.008*np.cos(2*a))*.96)-.014
            wind = smin(smin(wrap,tuck,.012),lower,.007) + .0012*np.cos(23*a+60*h)
            end = ell(p,(-.045,y-.050,-.089),(.046,.044,.020),rot(10,17,-12))
            return smin(wind,end,.012)
        def yarn(p,n):
            x,h,z = p.T
            h = h-y
            a = np.arctan2(x,z)
            rib = .92+.032*np.cos(a*149+14*h)+.084*noise(p,295)
            dy = h+.032+.008*np.cos(2*a)
            dye = srgb('#b54250')[None]*rib[:,None]
            dye = mix(dye,srgb('#692545')[None],.86*ss(.025,.004,abs(dy-.03)))
            edge = ss(.005,.001,abs(abs(dy)-.009))
            diamond = np.abs((a*13/np.pi+.5)%1-.5) + 52*abs(dy)
            return mix(dye,srgb('#f7ac4f')[None],.8*np.maximum(edge,ss(.40,.13,diamond)))
        shawl.add(folds,yarn,self.bNeckC,rough=.97)
        self.L.append(shawl)

    def barrette(self):
        # Two short pins follow one temple. They turn with the head.
        b = Layer('pin',.0017,210,self.hp+[-.15,.026,-.012],self.hp+[0,.191,.16])
        def pin(p):
            q = self.Q(p)
            a = cap(q,(-.076,.147,.047),(-.051,.153,.079),.0046,.003)
            c = cap(q,(-.079,.137,.046),(-.059,.142,.074),.0039,.0027)
            return np.minimum(a,c)*self.hs
        b.add(pin,'#efb940','head',rough=.45,metal=.18)
        self.L.append(b)

    def make(self):
        super().make()
        if self.__dict__.get('knit')=='diamonds':
            self.barrette()
        if self.__dict__.get('knit')=='shawl':
            self.winter()
        # A continuous gusset under the open collar. Follows the ribcage
        # instead of being pulled up by a head turn.
        if self.top.get('collar') and self.headgear != 'scarf':
            k=self.k
            skin=Layer('gusset', .0045*k, 650, [-.16,self.y(1.31),-.17],[.16,self.y(1.51),.14])
            def collar(p):
                radius=(.064 if self.fem else .067)*(.45+.55*k)
                below=ell(p,(0,self.y(1.399),-.020*k),(.129*k,.067*k,.097*k))
                above=ell(p,(0,self.y(1.436),-.014*k),(radius+.009,.042*k,radius+.01))
                back=ell(p,(0,self.y(1.446),-.069*k),(.082*k,.042*k,.034*k))
                return smin(smin(below,above,.012),back,.009) if self.__dict__.get('school') else smin(below,above,.012)
            cloth = self.jacket if self.__dict__.get('overcoat') else self.top
            skin.add(collar,cloth['c'],self.bNeckC,rough=.86)
            self.L.append(skin)

    def save(self, path, size=1024):
        for layer in self.L:
            layer.region = REGIONS.get(layer.name,0)
            if layer.name == 'hair' and self.beard in ('short', 'full'):
                layer.tris = 4250
                layer.voxel *= .72
            if layer.name == 'hands':
                layer.tris = 3400 if self.__dict__.get("wrestler") else 2700
                layer.voxel *= .84
        build(self.L, self.bones, path, size, dict(height=self.H, hipY=round(self.hipY,4),
              armBind=42, family=True),gutter=3)


def recipe(name):
    old = {'papa-elder': 'orange-turban-elder', 'kid-court': 'kid-blocks',
           'fare-nurse':'navy-hoodie-shy', 'fare-suit':'black-tux', 'fare-old':'blue-shirt-elder',
           'fare-harpal':'ivory-turban', 'fare-father':'blue-cardigan', 'bittu-elder':'blue-polo-elder'}
    o = deepcopy(CAST[old[name]] if name in old else CAST2[name])
    # The five people in the back of Papa's cab have their own winter
    # clothes. Keep the original adventure's portraits and meshes intact.
    if name == 'bittu-elder':
        # Keep the burnt orange in his wrap, the broad shoulders, nose and
        # jaw from the wrestling portrait. Over the years he has filled out.
        o.update(H=1.755, sw=.21, girth=1.23, belly=.54, skin='#93603f', hair='#726158',
                 nw=1.12, lidopen=.84, jaw=1.04, cheek=.49, brow=1.24, eye=.985, smile=.34,
                 age=.81, headgear='turban_soft', gearcol='#ab6031', beard='full', beardcol='#a8a096')
        o['top'].update(c='#8dafc6',sleeve=.92,hem=.885,sr=.02)
        o['jacket']=deepcopy(CAST['blue-cardigan']['jacket'])
        o['jacket'].update(c='#294d71',ease=.05,sr=.043,hem=.825)
        o['shoes']=deepcopy(CAST['orange-turban-elder']['shoes'])
    if name == 'fare-nurse':
        o.update(H=1.68, fem=True, girth=.97, sw=.166, eye=1.07, brow=.94, lash=.85, age=.23,
                 cheek=.82, smile=.27, young=0., lidopen=.96, lipcol='#85493e', jaw=.94,
                 hairstyle='tied', headgear=None, ears='stud',
                 top=dict(c='#5daca9',ease=.014,hem=.84,neck='v',vy=1.356),
                 jacket=dict(c='#303e64',pat='heather',ease=.038,sr=.03,hem=.788,
                             open=([.76,1.,1.19,1.46],[.02,.014,.036,.099]),rough=.9))
    if name == 'fare-suit':
        o.pop('extra',None)
        o.update(nw=.92, nl=.006, age=.36, jaw=1.12, chin=.003, cheek=-.19, brow=1.18,
                 smile=.08, lidopen=.91, hairstyle='fade', overcoat=True,
                 top=dict(c='#ede5d7',ease=.012,hem=.914,collar='shirt',gap=.18,po=dict(placket=1)),
                 jacket=dict(c='#3c3439',ease=.039,sr=.041,hem=.70,collar='shirt',gap=.53,
                             collarcol='#5c4845',open=([.72,1.,1.23,1.446],[.01,.004,.014,.089]),
                             rough=.77,fold=1.36))
    if name == 'fare-old':
        o.update(age=.91, brow=.96, fw=.974, chin=.0025, smile=.28, lidopen=.90,
                 glasses='thin', hair='#c2bbb1', beard='short', beardcol='#9c938c')
        o['jacket'] = deepcopy(CAST['blue-cardigan']['jacket'])
        o['jacket'].update(c='#5e5035',ease=.042,sr=.037)
    if name == 'fare-harpal':
        o.update(H=1.74, girth=.91, sw=.179, eye=1.075, lidopen=1.06, nw=1.03, age=.03,
                 brow=1.17, headgear='turban_soft', beard='short', jaw=.93, cheek=.41)
        o['jacket'] = deepcopy(CAST['blue-cardigan']['jacket'])
        o['jacket'].update(c='#83362f',ease=.04,sr=.04)
    if name == 'fare-father':
        o.update(eye=1.03, cheek=.44, smile=.46, age=.126, nw=1.22, fw=1.02)
        o['jacket'].update(c='#354971',ease=.034,sr=.03)
    if name == 'kid-court':
        o.update(knit='bands', wool=('#c1463c','#d2cfbf'), brow=.89, eye=1.04, smile=.32)
        o['top'].update(pat='heather', c='#eae1cb', po={})
        o['bottom'].update(ease=.012)
    if name.startswith('papa-'):
        o.update(fw=.996, nw={'papa-boy':1.,'papa-young':1.12,'papa-cab':1.16,'papa-elder':1.18}[name],
                 jaw=.97 if name=='papa-boy' else 1.02, nl=.001 if name=='papa-boy' else .003)
    if name in ('papa-young','bapu'):
        o.update(tunic=True,kurta_seams=True)
        o['top'].update(ease=.026,flare=.007,fold=1.14)
    if name == 'bapu':
        o.update(shawl_sleeve=True)
    if name == 'son':
        o.update(overcoat=True)
    if name == 'papa-boy':
        o.update(school=True)
        # The trousers were wider than the shirt tail at the hips. Leave room
        # for both the trouser seam and the folded fabric on the bicycle.
        o['top'].update(ease=.030,flare=.026,fold=1.17,collarcol='#859bc0')
        o['bottom'].update(ease=.013,taper=.003)
    if name == 'farmer':
        o.update(nw=1.17, cheek=.51, brow=1.19, jaw=1.035, fw=1.027)
    if name == 'shopkeeper':
        o.update(nw=1.04, cheek=.93, eye=.965, lidopen=.96, fw=1.09, jaw=1.06, chin=.003)
    if name == 'aunty':
        o.update(nw=.99, cheek=.78, eye=1.01, lidopen=1.08, fw=1.035, smile=.53)
    if name == 'granthi':
        o.update(nw=1.13, nl=.002, fw=.99, lidopen=.91, cheek=-.08, brow=1.24)
    if name == 'masterji':
        o.update(nw=1.02, nl=.003, fw=.98, lidopen=.92, chin=.002, cheek=.06)
    if name in ('pehlwan','rival','challenger'):
        # The vest stops over the belt. Allow for the shoulders to turn
        # independently from the hips during lateral pressure.
        o['top'].update(ease=.013,hem=.885)
        o.update(wrestler=True, eye=.99, lidopen=.94, smile=.07, jaw=1.12 if name=='rival' else 1.04,
                 cheek=.41 if name=='pehlwan' else .12)
    if name == 'papa-elder':
        o.update(brow=1.24, lidopen=.87, smile=.15, beardcol='#c4bcad')
        o['top'].update(c='#775642',po=dict(c2='#a48869',placket=1,btn='#432f20',p=.055))
    if name=='kid-red':
        o.update(knit='diamonds', wool=('#efaa32','#f4d8a1'), fw=1.01, cheek=.58, brow=.85, eye=1.05, smile=.6)
    if name=='kid-shawl':
        o.update(knit='shawl', hairstyle='bob', wool=('#df923b','#f2d2c1'), fw=1.035, cheek=.84, brow=.90, eye=1.09, smile=.18)
    if name=='kid-patka':
        o['top'].update(collar='turtle')
        o.update(knit='bands', wool=('#e99a35','#aad5dd'), fw=.98, cheek=.4, brow=1.04, jaw=.97, smile=.55)
    if name == 'sis-girl':
        # Bind the nape inset and the edging to her outer cardigan.
        # The red embroidery belongs only inside the front opening.
        o.update(tunic=True,overcoat=True)
        o['jacket'].update(ease=.037,hem=.813)
        o['top'].update(flare=.022,collarcol=o['jacket']['c'])
    if name in ('sis-girl','sis-elder'):
        o.update(fw=1.015, nw=.94, nl=-.001, brow=1., chin=.002, smile=.27)
    return o


if __name__ == '__main__':
    folder = os.environ.get('CAST_OUT',OUT)
    os.makedirs(folder,exist_ok=True)
    for name in sys.argv[1:] or ['papa-elder','kid-red','kid-patka','kid-shawl','kid-court','papa-boy',
                                'papa-young','papa-cab','sis-elder','sis-girl','son','bebe','bapu',
                                'aunty','farmer','granthi','shopkeeper','masterji','pehlwan','rival','challenger','bittu-elder',
                                'fare-nurse','fare-suit','fare-old','fare-harpal','fare-father']:
        Family(**recipe(name)).save(os.path.join(folder,name+'.glb'))
