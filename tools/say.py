import json,sys,wave,subprocess,os,numpy as np
from concurrent.futures import ProcessPoolExecutor
P={
'p_summit':"Radio check. I have you on the summit. Follow the crest south east. Cornices on your left, so stay off the edge.",
'p_step':"Hillary Step below you. It's narrow. Side-slip it, nice and slow.",
'p_ssummit':"South Summit. The ridge bends left from here. Follow it down to the Balcony.",
'p_balcony':"That's the Balcony. Leave the ridge here. Turn right, and drop down the snow face to the Col.",
'p_col':"South Col. We want the couloir on the west side. Skier's right of the Geneva Spur.",
'p_schrund':"Bergschrund below, at the foot of the couloir. There's one good snow bridge. I'll talk you onto it.",
'p_camp2':"Morning. It froze hard overnight. Let's go, before the sun gets to work on it.",
'p_camp1':"Stop, and listen. The way we planned has collapsed. Start down the right side, then work across left, to the rock under Nuptse.",
'p_buttress':"Rock wall on your left. Cross the snow shelf at its foot, then drop onto the avalanche slope.",
'p_bc':"That's it. You're down. You're actually down.",
'p_nsummit':"Radio check. I have you on the summit. North side today. Drop off to your left, and work down to the high snowfield.",
'p_nfield':"That's the high snowfield. The couloir starts at the bottom left corner. Nothing else goes.",
'p_nrope':"Stop there. It's bare rock for two hundred metres. Skis off, and clip in to the rope.",
'p_nfoot':"Skis on. This is the Hornbein. It's narrow, and it's icy. One turn at a time.",
'p_nmouth':"You're out of the couloir. Open face below you. There's rock on your right, so stay left of it.",
'p_nface':"Two cliffs below you. The way goes between them.",
'p_njap':"That's the Japanese Couloir. Stay in the middle, all the way to the glacier.",
'p_nschrund':"Bergschrund below you. Point them straight, and let them run.",
'p_ncamp1':"That's it. You're down. All of it.",
'dn':"Straight down the fall line.",'dn2':"Take the fall line. Straight down.",
'r1':"Angle down, skier's right.",'r2':"Traverse skier's right.",'r3':"Traverse hard right. Hold your height.",
'l1':"Angle down, skier's left.",'l2':"Traverse skier's left.",'l3':"Traverse hard left. Hold your height.",
'up':"You've dropped below the line. Side-step back up.",
'c9':"Come round to your nine o'clock.",'c10':"Head for your ten o'clock.",'c11':"A touch left. Eleven o'clock.",'c12':"Straight ahead.",'c1':"A touch right. One o'clock.",'c2':"Head for your two o'clock.",'c3':"Come round to your three o'clock.",'c6':"It's behind you. Turn around.",
'd30':"Thirty metres.",'d60':"Sixty metres.",'d100':"A hundred metres.",'d200':"Two hundred metres.",
'steep':"It steepens below you. Side-slip it.",'roll':"Rollover below. You won't see past it. Take it slow.",
'crev':"Stop! Stop! Stop! Crevasse, right below you.",'bridge':"Snow bridge ahead. Cross it square, and don't stop on it.",'rock':"Stop! There's rock below you. It doesn't go.",
'serac':"You're under seracs. Don't hang about.",'corn':"You're close to the cornice. Come right.",
'good1':"Good. Hold that line.",'good2':"Nice. Keep it rolling.",'good3':"Perfect. That's the line.",
'off1':"You're off the line. Stop there.",'off2':"From here, there's no way through that way.",
'fast':"Too fast. Bring the speed down.",'fog':"I've lost you in the cloud. Go on my voice.",'clear':"Cloud's lifting. I can see you again.",
'ppl':"Climbers ahead of you. Give them plenty of room.",'dawa':"Dawa's coming down behind you, on foot. He'll stick to the ridge.",
'ice':"Ice below you. Flat skis. Turn after it.",'tips':"Tips up! Ease off in the turns.",'soft':"Softer snow ahead of you. Keep your speed down.",'crust':"Crust ahead. Easy turns.",'broke':"You've gone through the crust. Ease off, and let it carry you.",'deep':"It's deep here. Sit back, and start your turns early.",
'fall':"Are you all right? Talk to me.",'rest':"Take a breath. Go when you're ready.",'again':"Copy. Say again."}
def f(k):
    from piper import PiperVoice,SynthesisConfig
    v=PiperVoice.load('voice/northern_english_male.onnx'); 
    for a in k:
        with wave.open(f'vo/{a}.wav','wb') as w: v.synthesize_wav(P[a],w,syn_config=SynthesisConfig(length_scale=.84 if a in('crev','rock','tips','ice','crust') else .95))
if __name__=='__main__':
    ks=list(P); todo=[k for k in ks if not os.path.exists(f'vo/{k}.wav')]  # delete a clip from vo/ to say it again
    with ProcessPoolExecutor(4) as p: list(p.map(f,[todo[i::4] for i in range(4)]))
    out=[];ix={};t=0;sr=22050
    for k in ks:
        w=wave.open(f'vo/{k}.wav');sr=w.getframerate();a=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype('f4')
        e=np.abs(a)>350;i=np.argmax(e);j=len(a)-np.argmax(e[::-1]);a=a[max(0,i-800):j+1500];a*=26000/np.abs(a).max()
        ix[k]=[round(t,3),round(len(a)/sr,3),P[k]];out+=[a,np.zeros(int(.3*sr),'f4')];t+=len(a)/sr+int(.3*sr)/sr
    w=wave.open('vo/_all.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes(np.concatenate(out).astype('<i2').tobytes());w.close()
    subprocess.run('ffmpeg -v error -y -i vo/_all.wav -b:a 40k assets/radio.mp3',shell=True,check=True)
    json.dump(ix,open('assets/radio.json','w'),indent=0);print(t,sr,os.path.getsize('assets/radio.mp3'))
