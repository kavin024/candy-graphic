export function createCandy(THREE) {
  const candy = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: "#ff68ae", roughness: .28, metalness: .08, clearcoat: .64 });
  const fold = new THREE.MeshPhysicalMaterial({ color: "#bf83ff", roughness: .32, metalness: .12, clearcoat: .5, side: THREE.DoubleSide });
  const ribbon = new THREE.MeshPhysicalMaterial({ color: "#ffe074", roughness: .3, clearcoat: .45 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), shell);
  body.scale.set(1.12, .78, .72);
  candy.add(body);

  for (const side of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(.68, .095, 14, 46), ribbon);
    band.position.x = side * .56;
    band.rotation.y = Math.PI / 2;
    band.scale.set(.94, .96, 1);
    candy.add(band);

    const wrapper = new THREE.CylinderGeometry(.66, .26, .95, 48, 12, true);
    const position = wrapper.attributes.position;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      const angle = Math.atan2(z, x);
      const amplitude = (y + .475) / .95;
      const pleat = Math.cos(angle * 8);
      const ripple = 1 + .15 * amplitude * pleat;
      position.setXYZ(i, x * ripple, y + .085 * amplitude ** 3 * pleat, z * ripple);
    }
    wrapper.computeVertexNormals();
    const end = new THREE.Mesh(wrapper, fold);
    end.rotation.z = side * -Math.PI / 2;
    end.position.x = side * 1.28;
    candy.add(end);
  }

  return candy;
}
