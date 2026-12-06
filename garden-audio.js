"use strict";

window.createGardenAudio = function createGardenAudio(button,slider,readout) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  let context, master, timer, noise, windGain;
  let stepDistance=0, lastStep=-Infinity;
  let enabled = false, preferenceSet = false;
  let volume=Number(slider.value)/100;
  let daylight = .8, listenerX = 0, listenerZ = -17, heading = 0;
  const next = { bird: 0, frog: 0, insect: 0 };
  const birds = [[-3,-14],[5,-11],[-8,5],[11,6]];
  const insects = [[-4,-9],[4,-10],[-5,9],[9,7]];
  const between = (min,max) => min+Math.random()*(max-min);
  function pickNearby(items) {
    const proximity=([x,z])=>Math.hypot(x-listenerX,z-listenerZ);
    const closest=[...items].sort((a,b)=>proximity(a)-proximity(b)).slice(0,2);
    return closest[Math.floor(Math.random()*closest.length)];
  }

  function applyVolume() {
    readout.value=Math.round(volume*100)+"%";
    if(context) master.gain.setTargetAtTime(enabled ? volume*1.85 : 0,context.currentTime,.045);
  }
  slider.addEventListener("input",() => {
    volume=Number(slider.value)/100;
    applyVolume();
    if(!enabled && volume>0 && Audio) {
      preferenceSet=true;
      enable();
    }
  });
  applyVolume();

  function setEnabled(value) {
    enabled = value;
    button.textContent = value ? "Sound on" : "Sound off";
    button.setAttribute("aria-pressed", String(value));
    if (!context) return;
    applyVolume();
    if (value) {
      next.bird=next.frog=next.insect=context.currentTime;
      context.resume().then(schedule).catch(() => {
        setEnabled(false);
        button.textContent="Enable sound";
      });
      if (!timer) timer = window.setInterval(schedule,100);
    } else {
      window.clearInterval(timer);
      timer = undefined;
    }
  }

  function enable() {
    if (!Audio) return;
    if (!context) {
      context = new Audio();
      master = context.createGain();
      master.gain.value = 0;
      const compressor=context.createDynamicsCompressor();
      compressor.threshold.value=-14;
      compressor.knee.value=18;
      compressor.ratio.value=4;
      compressor.attack.value=.004;
      compressor.release.value=.16;
      master.connect(compressor);
      compressor.connect(context.destination);
      noise=context.createBuffer(1,Math.ceil(context.sampleRate*3),context.sampleRate);
      const signal=noise.getChannelData(0);
      let low=0;
      for(let i=0;i<signal.length;i++) {
        low=.73*low+.27*(Math.random()*2-1);
        signal[i]=low;
      }
      const breeze=context.createBufferSource();
      const mellow=context.createBiquadFilter();
      windGain=context.createGain();
      windGain.gain.value=.075;
      breeze.buffer=noise;
      breeze.loop=true;
      mellow.type="lowpass";
      mellow.frequency.value=680;
      breeze.connect(mellow);
      mellow.connect(windGain);
      windGain.connect(master);
      const gust=context.createOscillator();
      const amount=context.createGain();
      gust.type="sine";
      gust.frequency.value=.19;
      amount.gain.value=.024;
      gust.connect(amount);
      amount.connect(windGain.gain);
      breeze.start();
      gust.start();
    }
    setEnabled(true);
  }

  if (Audio) {
    button.addEventListener("click",() => {
      preferenceSet = true;
      if (enabled) setEnabled(false);
      else enable();
    });
  } else {
    button.disabled = true;
    slider.disabled = true;
    button.textContent = "Sound unavailable";
  }

  function place(x,z,level,minimum) {
    const dx=x-listenerX,dz=z-listenerZ;
    const gain=context.createGain();
    const pan=context.createStereoPanner();
    gain.gain.value=level*(minimum+(1-minimum)/(1+(Math.hypot(dx,dz)/11)**1.65));
    pan.pan.value=Math.max(-.76,Math.min(.76,(dx*Math.cos(heading)-dz*Math.sin(heading))/12));
    gain.connect(pan);
    pan.connect(master);
    return { gain,pan };
  }

  function note(destination,type,at,duration,volume,frequencies) {
    const wave=context.createOscillator();
    const envelope=context.createGain();
    wave.type=type;
    frequencies.forEach((frequency,i) => {
      const time=at+i*duration/(frequencies.length-1);
      if(i===0) wave.frequency.setValueAtTime(frequency,at);
      else wave.frequency.exponentialRampToValueAtTime(frequency,time);
    });
    envelope.gain.setValueAtTime(.0001,at);
    envelope.gain.exponentialRampToValueAtTime(volume,at+Math.min(.025,duration*.29));
    envelope.gain.exponentialRampToValueAtTime(.0001,at+duration);
    wave.connect(envelope);
    envelope.connect(destination);
    wave.onended=()=>{wave.disconnect();envelope.disconnect();};
    wave.start(at);
    wave.stop(at+duration+.004);
  }

  function call(at,location,level,perform,minimum=.42) {
    const {gain,pan}=place(...location,level,minimum);
    const duration=perform(gain,at);
    window.setTimeout(()=>{gain.disconnect();pan.disconnect();},(duration+.35)*1000);
  }

  function bird(at) {
    call(at,pickNearby(birds),.84*daylight,(output,start)=>{
      const root=between(1450,2560);
      const count=Math.floor(between(2,5));
      for(let i=0;i<count;i++) {
        const pitch=root*between(.84,1.18);
        const begin=start+i*.145;
        note(output,"sine",begin,.132,.31,[pitch*.78,pitch*1.28,pitch, pitch*1.13]);
        note(output,"sine",begin,.102,.055,[pitch*1.56,pitch*2.56,pitch*2]);
      }
      return .15*count;
    });
  }

  function frog(at) {
    const level=.94+.19*(1-daylight);
    call(at,[between(5.6,8.4),between(1.4,3.6)],level,(output,start)=>{
      const root=between(205,270);
      const filter=context.createBiquadFilter();
      filter.type="lowpass";
      filter.frequency.value=1240;
      filter.Q.value=.8;
      filter.connect(output);
      for(let i=0;i<2;i++) {
        const begin=start+i*.29;
        const pitch=root*(1-i*.13);
        note(filter,"sawtooth",begin,.098,.265,[pitch*.7,pitch*1.20,pitch*.84]);
        note(filter,"triangle",begin+.095,.169,.35,[pitch*1.06,pitch*.84,pitch*.63]);
        for(let pulse=0;pulse<4;pulse++) {
          const t=begin+.11+pulse*.031;
          note(filter,"square",t,.039,.075,[pitch*2.45,pitch*1.90,pitch*1.52]);
        }
      }
      return .57;
    },.62);
  }

  function insect(at) {
    call(at,pickNearby(insects),.52*(1-daylight),(output,start)=>{
      const root=between(2800,4050);
      const count=Math.floor(between(2,5));
      for(let i=0;i<count;i++) for(let pulse=0;pulse<4;pulse++) {
        note(output,"sine",start+i*.187+pulse*.022,.030,.16,[root*.97,root,root*.95]);
      }
      return count*.19;
    });
  }

  function footstep(wet) {
    const at=context.currentTime+.012, duration=wet?.23:.13;
    const sound=context.createBufferSource();
    const filter=context.createBiquadFilter();
    const envelope=context.createGain();
    sound.buffer=noise;
    filter.type="bandpass";
    const frequency=wet?between(470,880):between(180,365);
    filter.frequency.setValueAtTime(frequency,at);
    filter.frequency.exponentialRampToValueAtTime(frequency*(wet?1.85:.72),at+duration);
    filter.Q.value=wet?.68:1.05;
    envelope.gain.setValueAtTime(.0001,at);
    envelope.gain.exponentialRampToValueAtTime(wet?.91:.92,at+.018);
    envelope.gain.exponentialRampToValueAtTime(.0001,at+duration);
    sound.connect(filter);
    filter.connect(envelope);
    envelope.connect(master);
    sound.onended=()=>{sound.disconnect();filter.disconnect();envelope.disconnect();};
    sound.start(at,between(0,2));
    sound.stop(at+duration);
    if(!wet) note(master,"sine",at,.095,.20,[147,84,57]);
  }

  function schedule() {
    if (!enabled || context.state!=="running") return;
    const at=context.currentTime+.06;
    if (at>=next.bird) {
      if (daylight>.28) bird(at);
      next.bird=at+between(1.1,2.7);
    }
    if (at>=next.frog) {
      frog(at+.11);
      next.frog=at+between(1.65,2.85);
    }
    if (at>=next.insect) {
      if (daylight<.56) insect(at+.07);
      next.insect=at+between(.41,1.45);
    }
  }

  return {
    start() {
      if (!preferenceSet && !enabled) enable();
    },
    setDaylight(value) {
      if((value>.28)!==(daylight>.28)) next.bird=0;
      if((value<.56)!==(daylight<.56)) next.insect=0;
      daylight=value;
    },
    walk(distance,wet) {
      if(!distance) {
        stepDistance=0;
        return;
      }
      if(!enabled || context.state!=="running") return;
      stepDistance+=distance;
      if(stepDistance<(wet?.54:.74) || context.currentTime-lastStep<.16) return;
      stepDistance=0;
      lastStep=context.currentTime;
      footstep(wet);
    },
    move(x,z,yaw) {
      listenerX=x;
      listenerZ=z;
      heading=yaw;
    }
  };
};
